-- BizPoint industry costing extensions v1
-- Additive: manufacturing, retail/trading and services. Apply after 202612170001_accounting_foundation.sql.

-- The inventory movement table below uses a workspace-scoped location reference.
alter table public.business_locations
  add constraint business_locations_id_workspace_uq unique(id,workspace_id);

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  employee_code text,
  full_name text not null,
  employment_type text not null default 'employee'
    check(employment_type in ('employee','contractor','freelancer')),
  department text,
  job_title text,
  standard_hourly_cost numeric(20,4) check(standard_hourly_cost >= 0),
  currency char(3) references public.currencies(code),
  status text not null default 'active' check(status in ('active','inactive','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,workspace_id),
  unique(business_profile_id,employee_code),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id)
);

create table if not exists public.inventory_valuation_settings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  valuation_method text not null check(valuation_method in ('fifo','moving_weighted_average')),
  effective_from date not null,
  effective_to date,
  allow_negative_stock boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id),
  check(effective_to is null or effective_to >= effective_from)
);
create index if not exists inventory_settings_effective_idx
 on public.inventory_valuation_settings(business_profile_id,effective_from desc);

create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  product_service_id uuid not null,
  location_id uuid,
  movement_type text not null check(movement_type in (
    'opening','purchase_receipt','sale_issue','sales_return','purchase_return',
    'production_issue','production_receipt','transfer_in','transfer_out',
    'adjustment_in','adjustment_out','write_off'
  )),
  movement_date date not null,
  quantity numeric(20,6) not null check(quantity > 0),
  unit_name text not null default 'unit',
  unit_cost numeric(20,4) check(unit_cost >= 0),
  currency char(3) references public.currencies(code),
  base_currency char(3) not null references public.currencies(code),
  exchange_rate numeric(24,10) not null default 1 check(exchange_rate > 0),
  source_table text,
  source_record_id uuid,
  status text not null default 'draft' check(status in ('draft','posted','reversed')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id),
  foreign key(product_service_id,workspace_id)
    references public.products_services(id,workspace_id),
  foreign key(location_id,workspace_id)
    references public.business_locations(id,workspace_id)
);
create index if not exists inventory_movements_product_date_idx
 on public.inventory_movements(product_service_id,movement_date,id);
create index if not exists inventory_movements_business_date_idx
 on public.inventory_movements(business_profile_id,movement_date desc);

create table if not exists public.inventory_cost_layers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  product_service_id uuid not null,
  receipt_movement_id uuid not null,
  received_date date not null,
  original_quantity numeric(20,6) not null check(original_quantity > 0),
  remaining_quantity numeric(20,6) not null check(remaining_quantity >= 0),
  unit_cost_base numeric(20,6) not null check(unit_cost_base >= 0),
  base_currency char(3) not null references public.currencies(code),
  created_at timestamptz not null default now(),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id),
  foreign key(product_service_id,workspace_id)
    references public.products_services(id,workspace_id),
  foreign key(receipt_movement_id)
    references public.inventory_movements(id),
  check(remaining_quantity <= original_quantity)
);
create index if not exists inventory_cost_layers_fifo_idx
 on public.inventory_cost_layers(product_service_id,received_date,id)
 where remaining_quantity > 0;

create table if not exists public.inventory_valuation_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  period_start date not null,
  period_end date not null,
  valuation_method text not null check(valuation_method in ('fifo','moving_weighted_average')),
  base_currency char(3) not null references public.currencies(code),
  inputs_snapshot jsonb not null,
  outputs jsonb not null,
  calculation_version text not null,
  run_by uuid references auth.users(id),
  run_at timestamptz not null default now(),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id),
  check(period_end >= period_start)
);

create table if not exists public.bills_of_materials (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  finished_product_id uuid not null,
  version_number integer not null default 1 check(version_number > 0),
  output_quantity numeric(20,6) not null default 1 check(output_quantity > 0),
  output_unit text not null default 'unit',
  effective_from date not null,
  effective_to date,
  status text not null default 'draft' check(status in ('draft','active','archived')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique(id,workspace_id),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id),
  foreign key(finished_product_id,workspace_id)
    references public.products_services(id,workspace_id),
  check(effective_to is null or effective_to >= effective_from)
);

create table if not exists public.bill_of_material_lines (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  bom_id uuid not null,
  component_product_id uuid not null,
  quantity_required numeric(20,6) not null check(quantity_required > 0),
  unit_name text not null default 'unit',
  expected_wastage_percent numeric(7,4) not null default 0
    check(expected_wastage_percent between 0 and 100),
  created_at timestamptz not null default now(),
  foreign key(bom_id,workspace_id)
    references public.bills_of_materials(id,workspace_id) on delete cascade,
  foreign key(component_product_id,workspace_id)
    references public.products_services(id,workspace_id)
);

create table if not exists public.production_orders (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  order_number text not null,
  bom_id uuid,
  finished_product_id uuid not null,
  planned_quantity numeric(20,6) not null check(planned_quantity > 0),
  completed_quantity numeric(20,6) not null default 0 check(completed_quantity >= 0),
  planned_start date,
  actual_start date,
  completed_date date,
  status text not null default 'planned'
    check(status in ('planned','released','in_progress','completed','cancelled')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,workspace_id),
  unique(business_profile_id,order_number),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id),
  foreign key(bom_id,workspace_id)
    references public.bills_of_materials(id,workspace_id),
  foreign key(finished_product_id,workspace_id)
    references public.products_services(id,workspace_id)
);
create index if not exists production_orders_business_status_idx
 on public.production_orders(business_profile_id,status,planned_start);

create table if not exists public.production_consumptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  production_order_id uuid not null,
  component_product_id uuid not null,
  quantity_consumed numeric(20,6) not null check(quantity_consumed > 0),
  unit_cost_base numeric(20,6) not null check(unit_cost_base >= 0),
  total_cost_base numeric(20,4) not null check(total_cost_base >= 0),
  inventory_movement_id uuid,
  consumed_at timestamptz not null default now(),
  foreign key(production_order_id,workspace_id)
    references public.production_orders(id,workspace_id) on delete cascade,
  foreign key(component_product_id,workspace_id)
    references public.products_services(id,workspace_id),
  foreign key(inventory_movement_id)
    references public.inventory_movements(id)
);

create table if not exists public.production_labour (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  production_order_id uuid not null,
  employee_id uuid,
  labour_description text,
  hours numeric(20,6) not null check(hours > 0),
  hourly_cost_base numeric(20,6) not null check(hourly_cost_base >= 0),
  total_cost_base numeric(20,4) not null check(total_cost_base >= 0),
  recorded_at timestamptz not null default now(),
  foreign key(production_order_id,workspace_id)
    references public.production_orders(id,workspace_id) on delete cascade,
  foreign key(employee_id,workspace_id)
    references public.employees(id,workspace_id)
);

create table if not exists public.production_overheads (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  production_order_id uuid not null,
  overhead_category text not null,
  allocation_basis text not null,
  basis_quantity numeric(20,6) not null check(basis_quantity >= 0),
  allocated_cost_base numeric(20,4) not null check(allocated_cost_base >= 0),
  created_at timestamptz not null default now(),
  foreign key(production_order_id,workspace_id)
    references public.production_orders(id,workspace_id) on delete cascade
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  customer_id uuid,
  project_code text,
  name text not null,
  billing_model text not null default 'fixed_fee'
    check(billing_model in ('fixed_fee','hourly','retainer','milestone','non_billable')),
  start_date date,
  end_date date,
  status text not null default 'active' check(status in ('draft','active','on_hold','completed','cancelled')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,workspace_id),
  unique(business_profile_id,project_code),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id),
  foreign key(customer_id,workspace_id)
    references public.customers(id,workspace_id),
  check(end_date is null or start_date is null or end_date >= start_date)
);

create table if not exists public.project_services (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid not null,
  product_service_id uuid,
  description text not null,
  agreed_quantity numeric(20,6) not null default 1 check(agreed_quantity > 0),
  agreed_unit_price numeric(20,4) not null check(agreed_unit_price >= 0),
  currency char(3) not null references public.currencies(code),
  created_at timestamptz not null default now(),
  foreign key(project_id,workspace_id)
    references public.projects(id,workspace_id) on delete cascade,
  foreign key(product_service_id,workspace_id)
    references public.products_services(id,workspace_id)
);

create table if not exists public.time_entries (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  project_id uuid,
  employee_id uuid,
  work_date date not null,
  description text,
  hours numeric(12,4) not null check(hours > 0),
  billable boolean not null default true,
  hourly_cost_base numeric(20,6) check(hourly_cost_base >= 0),
  currency char(3) references public.currencies(code),
  status text not null default 'draft' check(status in ('draft','approved','rejected')),
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id),
  foreign key(project_id,workspace_id)
    references public.projects(id,workspace_id),
  foreign key(employee_id,workspace_id)
    references public.employees(id,workspace_id)
);
create index if not exists time_entries_project_date_idx on public.time_entries(project_id,work_date desc);

create table if not exists public.cost_components (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  target_type text not null check(target_type in ('product','service','project','production_order','cost_pool')),
  target_id uuid not null,
  component_type text not null
    check(component_type in ('material','labour','variable_overhead','fixed_overhead','subcontractor','other')),
  description text,
  quantity numeric(20,6),
  unit_cost_base numeric(20,6),
  amount_base numeric(20,4) not null check(amount_base >= 0),
  base_currency char(3) not null references public.currencies(code),
  source_table text,
  source_record_id uuid,
  effective_date date not null,
  created_at timestamptz not null default now(),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id)
);
create index if not exists cost_components_target_idx on public.cost_components(workspace_id,target_type,target_id,effective_date);

create table if not exists public.cost_allocation_rules (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  name text not null,
  cost_pool text not null,
  allocation_basis text not null
    check(allocation_basis in ('labour_hours','machine_hours','units_produced','floor_area','direct_labour_cost','revenue','equal_share','manual')),
  effective_from date not null,
  effective_to date,
  status text not null default 'draft' check(status in ('draft','active','archived')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id),
  check(effective_to is null or effective_to >= effective_from)
);

create table if not exists public.cost_allocations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  allocation_rule_id uuid,
  calculation_run_id uuid,
  source_cost_component_id uuid,
  target_type text not null check(target_type in ('product','service','project','production_order')),
  target_id uuid not null,
  allocation_basis_quantity numeric(20,6),
  allocation_percentage numeric(9,6) check(allocation_percentage between 0 and 100),
  allocated_amount_base numeric(20,4) not null check(allocated_amount_base >= 0),
  base_currency char(3) not null references public.currencies(code),
  created_at timestamptz not null default now(),
  foreign key(allocation_rule_id) references public.cost_allocation_rules(id),
  foreign key(calculation_run_id) references public.calculation_runs(id),
  foreign key(source_cost_component_id) references public.cost_components(id)
);

create table if not exists public.product_cost_snapshots (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  product_service_id uuid not null,
  period_id uuid,
  unit_cost_base numeric(20,6) not null check(unit_cost_base >= 0),
  base_currency char(3) not null references public.currencies(code),
  costing_method text not null,
  calculation_version text not null,
  inputs_snapshot jsonb not null,
  calculated_at timestamptz not null default now(),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id),
  foreign key(product_service_id,workspace_id)
    references public.products_services(id,workspace_id),
  foreign key(period_id,workspace_id)
    references public.accounting_periods(id,workspace_id)
);

create table if not exists public.service_cost_snapshots (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  product_service_id uuid not null,
  period_id uuid,
  unit_cost_base numeric(20,6) not null check(unit_cost_base >= 0),
  base_currency char(3) not null references public.currencies(code),
  calculation_version text not null,
  inputs_snapshot jsonb not null,
  calculated_at timestamptz not null default now(),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id),
  foreign key(product_service_id,workspace_id)
    references public.products_services(id,workspace_id),
  foreign key(period_id,workspace_id)
    references public.accounting_periods(id,workspace_id)
);

-- Enable tenant RLS for all new domain tables.
do $$
declare t text;
begin
  foreach t in array array[
    'employees','inventory_valuation_settings','inventory_movements','inventory_cost_layers',
    'inventory_valuation_runs','bills_of_materials','bill_of_material_lines','production_orders',
    'production_consumptions','production_labour','production_overheads','projects','project_services',
    'time_entries','cost_components','cost_allocation_rules','cost_allocations',
    'product_cost_snapshots','service_cost_snapshots'
  ] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_workspace_member(workspace_id))',t||'_select_member',t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.has_workspace_role(workspace_id,array[''owner'',''admin'',''manager'']))',t||'_insert_manager',t);
    execute format('create policy %I on public.%I for update to authenticated using (public.has_workspace_role(workspace_id,array[''owner'',''admin'',''manager''])) with check (public.has_workspace_role(workspace_id,array[''owner'',''admin'',''manager'']))',t||'_update_manager',t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.has_workspace_role(workspace_id,array[''owner'',''admin'']))',t||'_delete_admin',t);
  end loop;
end $$;

do $$
declare t text;
begin
  foreach t in array array['employees','production_orders','projects'] loop
    execute format('create trigger %I_set_updated_at before update on public.%I for each row execute function public.set_updated_at()',t,t);
  end loop;
end $$;

-- Prevent direct status escalation on journal headers. Posting must use the validated RPC.
create or replace function public.guard_journal_entry_status()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if old.status <> new.status and new.status in ('posted','reversed') then
    if current_setting('bizpoint.allow_journal_post',true) is distinct from 'on' then
      raise exception 'Use the controlled journal posting or reversal operation.';
    end if;
  end if;
  if old.status in ('posted','reversed') and
     (new.entry_date is distinct from old.entry_date or
      new.period_id is distinct from old.period_id or
      new.business_profile_id is distinct from old.business_profile_id) then
    raise exception 'Posted journal entries cannot be re-dated or moved.';
  end if;
  return new;
end;
$$;
create trigger journal_entries_guard_status
 before update on public.journal_entries
 for each row execute function public.guard_journal_entry_status();

-- Replace the posting function to use the guarded transition.
create or replace function public.post_journal_entry(p_entry_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_workspace uuid;
  v_status text;
  v_period_status text;
  v_debits numeric(20,4);
  v_credits numeric(20,4);
  v_count integer;
begin
  select workspace_id,status into v_workspace,v_status
   from public.journal_entries where id=p_entry_id for update;
  if v_workspace is null then raise exception 'Journal entry not found'; end if;
  if not public.has_workspace_role(v_workspace,array['owner','admin','manager']) then
    raise exception 'Insufficient workspace permissions';
  end if;
  if v_status <> 'draft' then raise exception 'Only draft journal entries can be posted'; end if;
  select ap.status into v_period_status
   from public.journal_entries je join public.accounting_periods ap
    on ap.id=je.period_id and ap.workspace_id=je.workspace_id
   where je.id=p_entry_id;
  if v_period_status <> 'open' then raise exception 'Accounting period is not open'; end if;
  select count(*),coalesce(sum(base_debit),0),coalesce(sum(base_credit),0)
   into v_count,v_debits,v_credits
   from public.journal_entry_lines where journal_entry_id=p_entry_id;
  if v_count < 2 then raise exception 'A journal entry requires at least two lines'; end if;
  if round(v_debits,4) <> round(v_credits,4) then
    raise exception 'Journal entry is not balanced: debits %, credits %',v_debits,v_credits;
  end if;
  perform set_config('bizpoint.allow_journal_post','on',true);
  update public.journal_entries
   set status='posted',posted_at=now(),posted_by=(select auth.uid()),updated_at=now()
   where id=p_entry_id;
end;
$$;
revoke all on function public.post_journal_entry(uuid) from public;
grant execute on function public.post_journal_entry(uuid) to authenticated;

-- The migration creates structures only. Valuation and allocation algorithms are implemented
-- in the domain service layer and must be tested against controlled fixtures before activation.
