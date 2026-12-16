-- BizPoint initial workspace-based schema
-- Generated from docs/database-architecture-blueprint.md.
-- Review and apply only to the intended Supabase project after testing in a non-production project.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  slug text unique,
  default_currency char(3) not null default 'PKR',
  timezone text not null default 'Asia/Karachi',
  status text not null default 'active' check (status in ('active','suspended','archived')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin','manager','analyst','viewer')),
  status text not null default 'active' check (status in ('active','suspended')),
  joined_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table public.workspace_invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  email text not null,
  role text not null check (role in ('admin','manager','analyst','viewer')),
  token_hash text not null unique,
  invited_by uuid not null references auth.users(id),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.business_profiles (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 180),
  industry text,
  legal_structure text,
  stage text,
  size_band text,
  country_code char(2),
  financial_year_start_month smallint check (financial_year_start_month between 1 and 12),
  base_currency char(3) not null default 'PKR',
  is_primary boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id)
);
create unique index business_profiles_one_primary_per_workspace
  on public.business_profiles(workspace_id) where is_primary;

create table public.workspace_settings (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  reporting_currency char(3) not null default 'PKR',
  timezone text not null default 'Asia/Karachi',
  date_format text not null default 'YYYY-MM-DD',
  number_format text not null default '1,234.56',
  tax_display_preference text not null default 'exclusive'
    check (tax_display_preference in ('exclusive','inclusive')),
  default_reporting_period text not null default 'month'
    check (default_reporting_period in ('month','quarter','year')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.business_locations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  name text not null,
  address_line_1 text,
  address_line_2 text,
  city text,
  region text,
  postal_code text,
  country_code char(2),
  timezone text,
  status text not null default 'active' check (status in ('active','inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (business_profile_id, workspace_id)
    references public.business_profiles(id, workspace_id) on delete cascade
);

create table public.products_services (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid,
  name text not null,
  item_type text not null check (item_type in ('product','service')),
  sku text,
  description text,
  unit_name text not null default 'unit',
  currency char(3) not null default 'PKR',
  selling_price numeric(20,4) not null default 0 check (selling_price >= 0),
  default_variable_cost numeric(20,4) not null default 0 check (default_variable_cost >= 0),
  status text not null default 'active' check (status in ('active','archived')),
  archived_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (business_profile_id, workspace_id)
    references public.business_profiles(id, workspace_id)
);
create unique index products_services_workspace_sku
  on public.products_services(workspace_id, sku) where sku is not null;

create table public.financial_categories (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  category_type text not null check (category_type in ('income','expense')),
  parent_id uuid,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (parent_id, workspace_id)
    references public.financial_categories(id, workspace_id)
);
create unique index financial_categories_unique_name
  on public.financial_categories(workspace_id, category_type, lower(name));

create table public.financial_transactions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid,
  category_id uuid,
  product_service_id uuid,
  transaction_type text not null check (transaction_type in ('income','expense')),
  transaction_date date not null,
  amount numeric(20,4) not null check (amount >= 0),
  currency char(3) not null,
  description text,
  status text not null default 'recorded' check (status in ('draft','recorded','void')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (business_profile_id, workspace_id)
    references public.business_profiles(id, workspace_id),
  foreign key (category_id, workspace_id)
    references public.financial_categories(id, workspace_id),
  foreign key (product_service_id, workspace_id)
    references public.products_services(id, workspace_id)
);

create table public.cvp_scenarios (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid,
  name text not null,
  description text,
  currency char(3) not null,
  fixed_costs numeric(20,4) not null check (fixed_costs >= 0),
  target_profit numeric(20,4) not null default 0,
  period_type text not null default 'month' check (period_type in ('month','quarter','year','custom')),
  status text not null default 'active' check (status in ('active','archived')),
  version_number integer not null default 1 check (version_number > 0),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (business_profile_id, workspace_id)
    references public.business_profiles(id, workspace_id),
  unique (id, workspace_id)
);

create table public.cvp_scenario_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  scenario_id uuid not null,
  product_service_id uuid,
  label text not null,
  selling_price numeric(20,4) not null check (selling_price > 0),
  variable_cost_per_unit numeric(20,4) not null check (variable_cost_per_unit >= 0),
  expected_units numeric(20,4) not null default 0 check (expected_units >= 0),
  sales_mix_weight numeric(12,8) check (sales_mix_weight between 0 and 1),
  created_at timestamptz not null default now(),
  foreign key (product_service_id, workspace_id)
    references public.products_services(id, workspace_id),
  foreign key (scenario_id, workspace_id)
    references public.cvp_scenarios(id, workspace_id) on delete cascade
);
create index cvp_scenario_items_scenario_idx on public.cvp_scenario_items(scenario_id);

create table public.cvp_scenario_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  scenario_id uuid not null,
  scenario_version integer not null,
  calculation_version text not null,
  inputs_snapshot jsonb not null,
  outputs jsonb not null,
  run_by uuid not null references auth.users(id),
  run_at timestamptz not null default now(),
  foreign key (scenario_id, workspace_id)
    references public.cvp_scenarios(id, workspace_id) on delete cascade
);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid,
  name text not null,
  fiscal_period_start date not null,
  fiscal_period_end date not null,
  currency char(3) not null,
  version_number integer not null default 1 check (version_number > 0),
  status text not null default 'draft' check (status in ('draft','active','approved','archived')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (fiscal_period_end >= fiscal_period_start),
  foreign key (business_profile_id, workspace_id)
    references public.business_profiles(id, workspace_id),
  unique (id, workspace_id)
);

create table public.budget_line_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  budget_id uuid not null,
  category_id uuid,
  period_start date not null,
  amount numeric(20,4) not null,
  notes text,
  created_at timestamptz not null default now(),
  foreign key (category_id, workspace_id)
    references public.financial_categories(id, workspace_id),
  foreign key (budget_id, workspace_id)
    references public.budgets(id, workspace_id) on delete cascade
);
create index budget_line_items_budget_period_idx on public.budget_line_items(budget_id, period_start);

create table public.forecast_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  budget_id uuid,
  name text not null,
  method text not null,
  assumptions jsonb not null default '{}'::jsonb,
  calculation_version text not null,
  created_by uuid not null references auth.users(id),
  run_at timestamptz not null default now(),
  foreign key (budget_id, workspace_id) references public.budgets(id, workspace_id) on delete restrict,
  unique (id, workspace_id)
);

create table public.forecast_values (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  forecast_run_id uuid not null,
  period_start date not null,
  metric_key text not null,
  amount numeric(20,4) not null,
  currency char(3) not null,
  unique (forecast_run_id, period_start, metric_key),
  foreign key (forecast_run_id, workspace_id)
    references public.forecast_runs(id, workspace_id) on delete cascade
);

create table public.saved_reports (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  report_type text not null,
  name text not null,
  filters jsonb not null default '{}'::jsonb,
  snapshot jsonb,
  generated_by uuid not null references auth.users(id),
  generated_at timestamptz not null default now()
);

create table public.audit_events (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  notification_type text not null,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- Updated-at triggers
do $$
declare t text;
begin
  foreach t in array array['profiles','workspaces','business_profiles','workspace_settings','business_locations','products_services','financial_transactions','cvp_scenarios','budgets'] loop
    execute format('create trigger %I_set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- Profile provisioning on Supabase Auth signup
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles(user_id, display_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'full_name',''))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_auth_user();

-- Workspace authorization helpers. SECURITY DEFINER avoids recursive membership-table RLS.
create or replace function public.is_workspace_member(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = p_workspace_id
      and wm.user_id = (select auth.uid())
      and wm.status = 'active'
  );
$$;

create or replace function public.has_workspace_role(p_workspace_id uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = p_workspace_id
      and wm.user_id = (select auth.uid())
      and wm.status = 'active'
      and wm.role = any(p_roles)
  );
$$;

revoke all on function public.is_workspace_member(uuid) from public;
revoke all on function public.has_workspace_role(uuid,text[]) from public;
grant execute on function public.is_workspace_member(uuid) to authenticated;
grant execute on function public.has_workspace_role(uuid,text[]) to authenticated;

-- RLS is enabled for every public application table.
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_invitations enable row level security;
alter table public.business_profiles enable row level security;
alter table public.workspace_settings enable row level security;
alter table public.business_locations enable row level security;
alter table public.products_services enable row level security;
alter table public.financial_categories enable row level security;
alter table public.financial_transactions enable row level security;
alter table public.cvp_scenarios enable row level security;
alter table public.cvp_scenario_items enable row level security;
alter table public.cvp_scenario_runs enable row level security;
alter table public.budgets enable row level security;
alter table public.budget_line_items enable row level security;
alter table public.forecast_runs enable row level security;
alter table public.forecast_values enable row level security;
alter table public.saved_reports enable row level security;
alter table public.audit_events enable row level security;
alter table public.notifications enable row level security;

-- Profiles: a user can read and update only their own profile.
create policy profiles_select_self on public.profiles for select to authenticated using (user_id = (select auth.uid()));
create policy profiles_update_self on public.profiles for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Workspace creation and initial Owner membership will be performed through a server-side
-- transaction/RPC in the next implementation phase. No direct client insert policy is added.
create policy workspaces_select_member on public.workspaces for select to authenticated using (public.is_workspace_member(id));
create policy workspaces_update_admin on public.workspaces for update to authenticated using (public.has_workspace_role(id, array['owner','admin'])) with check (public.has_workspace_role(id, array['owner','admin']));
create policy workspaces_delete_owner on public.workspaces for delete to authenticated using (public.has_workspace_role(id, array['owner']));

create policy members_select_member on public.workspace_members for select to authenticated using (public.is_workspace_member(workspace_id));
create policy members_insert_admin on public.workspace_members for insert to authenticated with check (public.has_workspace_role(workspace_id, array['owner','admin']) and role <> 'owner');
create policy members_update_admin on public.workspace_members for update to authenticated using (public.has_workspace_role(workspace_id, array['owner','admin']) and role <> 'owner') with check (public.has_workspace_role(workspace_id, array['owner','admin']) and role <> 'owner');
create policy members_delete_admin on public.workspace_members for delete to authenticated using (public.has_workspace_role(workspace_id, array['owner','admin']) and role <> 'owner');

create policy invitations_select_admin on public.workspace_invitations for select to authenticated using (public.has_workspace_role(workspace_id, array['owner','admin']));
create policy invitations_insert_admin on public.workspace_invitations for insert to authenticated with check (public.has_workspace_role(workspace_id, array['owner','admin']));
create policy invitations_update_admin on public.workspace_invitations for update to authenticated using (public.has_workspace_role(workspace_id, array['owner','admin'])) with check (public.has_workspace_role(workspace_id, array['owner','admin']));
create policy invitations_delete_admin on public.workspace_invitations for delete to authenticated using (public.has_workspace_role(workspace_id, array['owner','admin']));

-- Workspace-scoped data: members can read; write roles are domain-specific.
create policy business_profiles_select on public.business_profiles for select to authenticated using (public.is_workspace_member(workspace_id));
create policy business_profiles_write on public.business_profiles for all to authenticated using (public.has_workspace_role(workspace_id, array['owner','admin','manager'])) with check (public.has_workspace_role(workspace_id, array['owner','admin','manager']));
create policy workspace_settings_select on public.workspace_settings for select to authenticated using (public.is_workspace_member(workspace_id));
create policy workspace_settings_write on public.workspace_settings for all to authenticated using (public.has_workspace_role(workspace_id, array['owner','admin'])) with check (public.has_workspace_role(workspace_id, array['owner','admin']));

create policy locations_select on public.business_locations for select to authenticated using (public.is_workspace_member(workspace_id));
create policy locations_write on public.business_locations for all to authenticated using (public.has_workspace_role(workspace_id, array['owner','admin','manager'])) with check (public.has_workspace_role(workspace_id, array['owner','admin','manager']));

create policy products_select on public.products_services for select to authenticated using (public.is_workspace_member(workspace_id));
create policy products_write on public.products_services for all to authenticated using (public.has_workspace_role(workspace_id, array['owner','admin','manager'])) with check (public.has_workspace_role(workspace_id, array['owner','admin','manager']));

create policy categories_select on public.financial_categories for select to authenticated using (public.is_workspace_member(workspace_id));
create policy categories_write on public.financial_categories for all to authenticated using (public.has_workspace_role(workspace_id, array['owner','admin','manager'])) with check (public.has_workspace_role(workspace_id, array['owner','admin','manager']));

create policy transactions_select on public.financial_transactions for select to authenticated using (public.is_workspace_member(workspace_id));
create policy transactions_write on public.financial_transactions for all to authenticated using (public.has_workspace_role(workspace_id, array['owner','admin','manager'])) with check (public.has_workspace_role(workspace_id, array['owner','admin','manager']));

create policy cvp_scenarios_select on public.cvp_scenarios for select to authenticated using (public.is_workspace_member(workspace_id));
create policy cvp_scenarios_write on public.cvp_scenarios for all to authenticated using (public.has_workspace_role(workspace_id, array['owner','admin','manager','analyst'])) with check (public.has_workspace_role(workspace_id, array['owner','admin','manager','analyst']));

create policy cvp_items_select on public.cvp_scenario_items for select to authenticated using (public.is_workspace_member(workspace_id));
create policy cvp_items_write on public.cvp_scenario_items for all to authenticated using (public.has_workspace_role(workspace_id, array['owner','admin','manager','analyst'])) with check (public.has_workspace_role(workspace_id, array['owner','admin','manager','analyst']));

create policy cvp_runs_select on public.cvp_scenario_runs for select to authenticated using (public.is_workspace_member(workspace_id));
create policy cvp_runs_insert on public.cvp_scenario_runs for insert to authenticated with check (public.has_workspace_role(workspace_id, array['owner','admin','manager','analyst']) and run_by = (select auth.uid()));

create policy budgets_select on public.budgets for select to authenticated using (public.is_workspace_member(workspace_id));
create policy budgets_write on public.budgets for all to authenticated using (public.has_workspace_role(workspace_id, array['owner','admin','manager','analyst'])) with check (public.has_workspace_role(workspace_id, array['owner','admin','manager','analyst']));

create policy budget_lines_select on public.budget_line_items for select to authenticated using (public.is_workspace_member(workspace_id));
create policy budget_lines_write on public.budget_line_items for all to authenticated using (public.has_workspace_role(workspace_id, array['owner','admin','manager','analyst'])) with check (public.has_workspace_role(workspace_id, array['owner','admin','manager','analyst']));

create policy forecast_runs_select on public.forecast_runs for select to authenticated using (public.is_workspace_member(workspace_id));
create policy forecast_runs_write on public.forecast_runs for all to authenticated using (public.has_workspace_role(workspace_id, array['owner','admin','manager','analyst'])) with check (public.has_workspace_role(workspace_id, array['owner','admin','manager','analyst']));

create policy forecast_values_select on public.forecast_values for select to authenticated using (public.is_workspace_member(workspace_id));
create policy forecast_values_write on public.forecast_values for all to authenticated using (public.has_workspace_role(workspace_id, array['owner','admin','manager','analyst'])) with check (public.has_workspace_role(workspace_id, array['owner','admin','manager','analyst']));

create policy reports_select on public.saved_reports for select to authenticated using (public.is_workspace_member(workspace_id));
create policy reports_insert on public.saved_reports for insert to authenticated with check (public.has_workspace_role(workspace_id, array['owner','admin','manager','analyst']) and generated_by = (select auth.uid()));

create policy audit_select_admin on public.audit_events for select to authenticated using (public.has_workspace_role(workspace_id, array['owner','admin']));
create policy notifications_select_self on public.notifications for select to authenticated using (recipient_user_id = (select auth.uid()) and public.is_workspace_member(workspace_id));
create policy notifications_update_self on public.notifications for update to authenticated using (recipient_user_id = (select auth.uid()) and public.is_workspace_member(workspace_id)) with check (recipient_user_id = (select auth.uid()) and public.is_workspace_member(workspace_id));

-- Helpful indexes for tenant-scoped queries and reporting.
create index workspace_members_user_idx on public.workspace_members(user_id, status);
create index workspace_invitations_workspace_idx on public.workspace_invitations(workspace_id, expires_at);
create index business_profiles_workspace_idx on public.business_profiles(workspace_id);
create index business_locations_workspace_idx on public.business_locations(workspace_id);
create index products_services_workspace_idx on public.products_services(workspace_id, status);
create index financial_transactions_workspace_date_idx on public.financial_transactions(workspace_id, transaction_date desc);
create index cvp_scenarios_workspace_idx on public.cvp_scenarios(workspace_id, created_at desc);
create index cvp_scenario_runs_scenario_idx on public.cvp_scenario_runs(scenario_id, run_at desc);
create index budgets_workspace_period_idx on public.budgets(workspace_id, fiscal_period_start, fiscal_period_end);
create index forecast_runs_workspace_idx on public.forecast_runs(workspace_id, run_at desc);
create index saved_reports_workspace_idx on public.saved_reports(workspace_id, generated_at desc);
create index audit_events_workspace_time_idx on public.audit_events(workspace_id, occurred_at desc);
create index notifications_recipient_unread_idx on public.notifications(recipient_user_id, read_at, created_at desc);

-- NOTE: workspace bootstrap RPC, invitation acceptance, stricter immutable audit controls,
-- currency validation, and automated RLS integration tests are follow-up migration tasks.
