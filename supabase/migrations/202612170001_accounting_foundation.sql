-- BizPoint accounting foundation v1
-- Additive migration. Does not modify or delete existing transaction, CVP, budget or demo records.
-- Apply only after review and in a non-production Supabase project first.

create table if not exists public.currencies (
  code char(3) primary key,
  name text not null,
  symbol text,
  decimal_places smallint not null default 2 check (decimal_places between 0 and 4),
  is_active boolean not null default true
);

insert into public.currencies(code,name,symbol,decimal_places) values
 ('PKR','Pakistani Rupee','Rs',2),('USD','US Dollar','$',2),
 ('EUR','Euro','€',2),('GBP','Pound Sterling','£',2),
 ('AED','UAE Dirham','د.إ',2),('SAR','Saudi Riyal','ر.س',2)
on conflict (code) do nothing;

create table if not exists public.exchange_rates (
  id uuid primary key default gen_random_uuid(),
  from_currency char(3) not null references public.currencies(code),
  to_currency char(3) not null references public.currencies(code),
  rate numeric(24,10) not null check (rate > 0),
  rate_date date not null,
  rate_type text not null default 'spot' check (rate_type in ('spot','transaction','closing','average','manual')),
  source text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique(from_currency,to_currency,rate_date,rate_type),
  check(from_currency <> to_currency)
);
create index if not exists exchange_rates_lookup_idx
 on public.exchange_rates(from_currency,to_currency,rate_date desc);

create table if not exists public.accounting_periods (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  name text not null,
  period_type text not null check (period_type in ('month','quarter','year','custom')),
  period_start date not null,
  period_end date not null,
  status text not null default 'open' check (status in ('open','closed','locked')),
  closed_at timestamptz,
  closed_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique(id,workspace_id),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id) on delete cascade,
  check(period_end >= period_start)
);
create index if not exists accounting_periods_business_dates_idx
 on public.accounting_periods(business_profile_id,period_start,period_end);

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  account_code text not null,
  account_name text not null,
  account_type text not null check (account_type in ('asset','liability','equity','revenue','cost_of_sales','expense','other_income')),
  parent_account_id uuid,
  is_control_account boolean not null default false,
  is_system_account boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,workspace_id),
  unique(business_profile_id,account_code),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id) on delete cascade,
  foreign key(parent_account_id,workspace_id)
    references public.accounts(id,workspace_id)
);
create index if not exists accounts_business_type_idx on public.accounts(business_profile_id,account_type);

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  period_id uuid not null,
  entry_number text not null,
  entry_date date not null,
  description text,
  source_type text not null default 'manual',
  source_id uuid,
  status text not null default 'draft' check (status in ('draft','posted','reversed')),
  posted_at timestamptz,
  posted_by uuid references auth.users(id),
  reversal_of_id uuid,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,workspace_id),
  unique(business_profile_id,entry_number),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id),
  foreign key(period_id,workspace_id)
    references public.accounting_periods(id,workspace_id),
  foreign key(reversal_of_id,workspace_id)
    references public.journal_entries(id,workspace_id),
  check(entry_date is not null)
);
create index if not exists journal_entries_business_date_idx
 on public.journal_entries(business_profile_id,entry_date desc);
create index if not exists journal_entries_source_idx
 on public.journal_entries(workspace_id,source_type,source_id);

create table if not exists public.journal_entry_lines (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  journal_entry_id uuid not null,
  line_number integer not null check(line_number > 0),
  account_id uuid not null,
  description text,
  debit numeric(20,4) not null default 0 check(debit >= 0),
  credit numeric(20,4) not null default 0 check(credit >= 0),
  transaction_currency char(3) not null references public.currencies(code),
  transaction_amount numeric(20,4) not null check(transaction_amount >= 0),
  exchange_rate numeric(24,10) not null default 1 check(exchange_rate > 0),
  base_currency char(3) not null references public.currencies(code),
  base_debit numeric(20,4) not null default 0 check(base_debit >= 0),
  base_credit numeric(20,4) not null default 0 check(base_credit >= 0),
  created_at timestamptz not null default now(),
  foreign key(journal_entry_id,workspace_id)
    references public.journal_entries(id,workspace_id) on delete cascade,
  foreign key(account_id,workspace_id)
    references public.accounts(id,workspace_id),
  unique(journal_entry_id,line_number),
  check ((debit = 0 or credit = 0) and (base_debit = 0 or base_credit = 0)),
  check (round(transaction_amount * exchange_rate,4) >= 0)
);
create index if not exists journal_lines_account_idx on public.journal_entry_lines(account_id,journal_entry_id);

create table if not exists public.cost_classifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  name text not null,
  cost_behaviour text not null default 'unknown'
    check(cost_behaviour in ('fixed','variable','mixed','step_fixed','unknown')),
  traceability text not null default 'unclassified'
    check(traceability in ('direct','indirect','shared','unclassified')),
  functional_area text not null default 'unclassified'
    check(functional_area in ('production','selling','administration','distribution','service_delivery','unclassified')),
  cost_treatment text not null default 'period_cost'
    check(cost_treatment in ('product_cost','period_cost','not_applicable')),
  source text not null default 'user'
    check(source in ('system_suggestion','user','import')),
  confidence numeric(5,4) check(confidence between 0 and 1),
  rationale text,
  review_status text not null default 'suggested'
    check(review_status in ('suggested','approved','overridden','rejected')),
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  effective_from date not null default current_date,
  effective_to date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id),
  check(effective_to is null or effective_to >= effective_from)
);
create index if not exists cost_classifications_business_idx
 on public.cost_classifications(business_profile_id,review_status,effective_from desc);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  name text not null,
  customer_type text not null default 'business' check(customer_type in ('individual','business')),
  default_currency char(3) references public.currencies(code),
  email text,
  phone text,
  status text not null default 'active' check(status in ('active','inactive','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,workspace_id),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id)
);
create index if not exists customers_business_name_idx on public.customers(business_profile_id,lower(name));

create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  name text not null,
  supplier_type text not null default 'business' check(supplier_type in ('individual','business')),
  default_currency char(3) references public.currencies(code),
  email text,
  phone text,
  status text not null default 'active' check(status in ('active','inactive','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,workspace_id),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id)
);
create index if not exists suppliers_business_name_idx on public.suppliers(business_profile_id,lower(name));

create table if not exists public.sales_documents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  customer_id uuid,
  document_number text not null,
  document_type text not null default 'invoice'
    check(document_type in ('invoice','credit_note','cash_sale')),
  document_date date not null,
  due_date date,
  currency char(3) not null references public.currencies(code),
  exchange_rate numeric(24,10) not null default 1 check(exchange_rate > 0),
  base_currency char(3) not null references public.currencies(code),
  subtotal numeric(20,4) not null default 0,
  discount_total numeric(20,4) not null default 0,
  tax_total numeric(20,4) not null default 0,
  total numeric(20,4) not null default 0,
  base_total numeric(20,4) not null default 0,
  status text not null default 'draft' check(status in ('draft','issued','partially_paid','paid','void')),
  source text not null default 'manual' check(source in ('manual','import','system')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,workspace_id),
  unique(business_profile_id,document_number),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id),
  foreign key(customer_id,workspace_id)
    references public.customers(id,workspace_id),
  check(due_date is null or due_date >= document_date),
  check(subtotal >= 0 and discount_total >= 0 and tax_total >= 0 and total >= 0 and base_total >= 0)
);
create index if not exists sales_documents_business_date_idx on public.sales_documents(business_profile_id,document_date desc);

create table if not exists public.sales_document_lines (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  sales_document_id uuid not null,
  product_service_id uuid,
  description text not null,
  quantity numeric(20,6) not null check(quantity > 0),
  unit_name text not null default 'unit',
  unit_price numeric(20,4) not null check(unit_price >= 0),
  discount_amount numeric(20,4) not null default 0 check(discount_amount >= 0),
  tax_amount numeric(20,4) not null default 0 check(tax_amount >= 0),
  line_total numeric(20,4) not null check(line_total >= 0),
  base_line_total numeric(20,4) not null check(base_line_total >= 0),
  created_at timestamptz not null default now(),
  foreign key(sales_document_id,workspace_id)
    references public.sales_documents(id,workspace_id) on delete cascade,
  foreign key(product_service_id,workspace_id)
    references public.products_services(id,workspace_id)
);
create index if not exists sales_lines_document_idx on public.sales_document_lines(sales_document_id);

create table if not exists public.purchase_documents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  supplier_id uuid,
  document_number text not null,
  document_type text not null default 'bill'
    check(document_type in ('bill','debit_note','purchase_receipt')),
  document_date date not null,
  due_date date,
  currency char(3) not null references public.currencies(code),
  exchange_rate numeric(24,10) not null default 1 check(exchange_rate > 0),
  base_currency char(3) not null references public.currencies(code),
  subtotal numeric(20,4) not null default 0,
  discount_total numeric(20,4) not null default 0,
  tax_total numeric(20,4) not null default 0,
  freight_total numeric(20,4) not null default 0,
  total numeric(20,4) not null default 0,
  base_total numeric(20,4) not null default 0,
  status text not null default 'draft' check(status in ('draft','received','partially_paid','paid','void')),
  source text not null default 'manual' check(source in ('manual','import','system')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,workspace_id),
  unique(business_profile_id,document_number),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id),
  foreign key(supplier_id,workspace_id)
    references public.suppliers(id,workspace_id),
  check(due_date is null or due_date >= document_date),
  check(subtotal >= 0 and discount_total >= 0 and tax_total >= 0 and freight_total >= 0 and total >= 0 and base_total >= 0)
);
create index if not exists purchase_documents_business_date_idx on public.purchase_documents(business_profile_id,document_date desc);

create table if not exists public.purchase_document_lines (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  purchase_document_id uuid not null,
  product_service_id uuid,
  description text not null,
  quantity numeric(20,6) not null check(quantity > 0),
  unit_name text not null default 'unit',
  unit_cost numeric(20,4) not null check(unit_cost >= 0),
  discount_amount numeric(20,4) not null default 0 check(discount_amount >= 0),
  tax_amount numeric(20,4) not null default 0 check(tax_amount >= 0),
  line_total numeric(20,4) not null check(line_total >= 0),
  base_line_total numeric(20,4) not null check(base_line_total >= 0),
  created_at timestamptz not null default now(),
  foreign key(purchase_document_id,workspace_id)
    references public.purchase_documents(id,workspace_id) on delete cascade,
  foreign key(product_service_id,workspace_id)
    references public.products_services(id,workspace_id)
);
create index if not exists purchase_lines_document_idx on public.purchase_document_lines(purchase_document_id);

create table if not exists public.expense_documents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  supplier_id uuid,
  document_number text,
  expense_date date not null,
  description text not null,
  currency char(3) not null references public.currencies(code),
  exchange_rate numeric(24,10) not null default 1 check(exchange_rate > 0),
  base_currency char(3) not null references public.currencies(code),
  amount numeric(20,4) not null check(amount >= 0),
  base_amount numeric(20,4) not null check(base_amount >= 0),
  status text not null default 'recorded' check(status in ('draft','recorded','void')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,workspace_id),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id),
  foreign key(supplier_id,workspace_id)
    references public.suppliers(id,workspace_id)
);
create index if not exists expense_documents_business_date_idx on public.expense_documents(business_profile_id,expense_date desc);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  direction text not null check(direction in ('in','out')),
  payment_date date not null,
  currency char(3) not null references public.currencies(code),
  amount numeric(20,4) not null check(amount > 0),
  exchange_rate numeric(24,10) not null default 1 check(exchange_rate > 0),
  base_currency char(3) not null references public.currencies(code),
  base_amount numeric(20,4) not null check(base_amount > 0),
  payment_method text,
  reference text,
  notes text,
  status text not null default 'recorded' check(status in ('draft','recorded','void')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique(id,workspace_id),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id)
);
create index if not exists payments_business_date_idx on public.payments(business_profile_id,payment_date desc);

create table if not exists public.payment_allocations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  payment_id uuid not null,
  sales_document_id uuid,
  purchase_document_id uuid,
  allocated_amount numeric(20,4) not null check(allocated_amount > 0),
  created_at timestamptz not null default now(),
  foreign key(payment_id,workspace_id) references public.payments(id,workspace_id) on delete cascade,
  foreign key(sales_document_id,workspace_id) references public.sales_documents(id,workspace_id),
  foreign key(purchase_document_id,workspace_id) references public.purchase_documents(id,workspace_id),
  check ((sales_document_id is not null)::int + (purchase_document_id is not null)::int = 1)
);
create index if not exists payment_allocations_payment_idx on public.payment_allocations(payment_id);

create table if not exists public.manual_financial_entries (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  category_id uuid,
  entry_date date not null,
  entry_type text not null check(entry_type in ('income','expense','adjustment')),
  description text not null,
  amount numeric(20,4) not null check(amount >= 0),
  currency char(3) not null references public.currencies(code),
  exchange_rate numeric(24,10) not null default 1 check(exchange_rate > 0),
  base_currency char(3) not null references public.currencies(code),
  base_amount numeric(20,4) not null check(base_amount >= 0),
  status text not null default 'draft' check(status in ('draft','recorded','void')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id),
  foreign key(category_id,workspace_id)
    references public.financial_categories(id,workspace_id)
);
create index if not exists manual_entries_business_date_idx on public.manual_financial_entries(business_profile_id,entry_date desc);

-- Classification suggestion/approval history is separate from source transactions.
create table if not exists public.transaction_classification_reviews (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  source_table text not null,
  source_record_id uuid not null,
  suggested_behaviour text not null default 'unknown'
    check(suggested_behaviour in ('fixed','variable','mixed','step_fixed','unknown')),
  suggested_traceability text not null default 'unclassified'
    check(suggested_traceability in ('direct','indirect','shared','unclassified')),
  suggested_functional_area text not null default 'unclassified'
    check(suggested_functional_area in ('production','selling','administration','distribution','service_delivery','unclassified')),
  suggested_treatment text not null default 'period_cost'
    check(suggested_treatment in ('product_cost','period_cost','not_applicable')),
  confidence numeric(5,4) check(confidence between 0 and 1),
  rationale text,
  approved_behaviour text,
  approved_traceability text,
  approved_functional_area text,
  approved_treatment text,
  review_status text not null default 'suggested'
    check(review_status in ('suggested','approved','overridden','rejected')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id),
  unique(source_table,source_record_id)
);

-- Reproducible, domain-neutral calculation history.
create table if not exists public.calculation_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  business_profile_id uuid not null,
  calculation_type text not null,
  calculation_version text not null,
  period_id uuid,
  currency char(3) references public.currencies(code),
  inputs_snapshot jsonb not null,
  policy_snapshot jsonb not null default '{}'::jsonb,
  outputs jsonb not null,
  run_by uuid references auth.users(id),
  run_at timestamptz not null default now(),
  foreign key(business_profile_id,workspace_id)
    references public.business_profiles(id,workspace_id),
  foreign key(period_id,workspace_id)
    references public.accounting_periods(id,workspace_id)
);
create index if not exists calculation_runs_business_type_idx
 on public.calculation_runs(business_profile_id,calculation_type,run_at desc);

-- Updated-at triggers for new mutable entities.
do $$
declare t text;
begin
  foreach t in array array['accounts','customers','suppliers','sales_documents','purchase_documents','expense_documents'] loop
    execute format('create trigger %I_set_updated_at before update on public.%I for each row execute function public.set_updated_at()',t,t);
  end loop;
end $$;

-- Every new workspace-owned table receives RLS. Membership is the read boundary;
-- write roles follow the existing BizPoint workspace role model.
do $$
declare t text;
begin
  foreach t in array array[
    'accounting_periods','accounts','journal_entries','journal_entry_lines',
    'cost_classifications','customers','suppliers','sales_documents','sales_document_lines',
    'purchase_documents','purchase_document_lines','expense_documents','payments',
    'payment_allocations','manual_financial_entries','transaction_classification_reviews',
    'calculation_runs'
  ] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_workspace_member(workspace_id))',t||'_select_member',t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.has_workspace_role(workspace_id,array[''owner'',''admin'',''manager'']))',t||'_insert_manager',t);
    execute format('create policy %I on public.%I for update to authenticated using (public.has_workspace_role(workspace_id,array[''owner'',''admin'',''manager''])) with check (public.has_workspace_role(workspace_id,array[''owner'',''admin'',''manager'']))',t||'_update_manager',t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.has_workspace_role(workspace_id,array[''owner'',''admin'']))',t||'_delete_admin',t);
  end loop;
end $$;

-- Currency reference data is globally readable; only service/admin migrations should mutate it.
alter table public.currencies enable row level security;
create policy currencies_select_authenticated on public.currencies
 for select to authenticated using (true);
alter table public.exchange_rates enable row level security;
create policy exchange_rates_select_authenticated on public.exchange_rates
 for select to authenticated using (true);
create policy exchange_rates_insert_member on public.exchange_rates
 for insert to authenticated with check (created_by = (select auth.uid()));

-- Prevent direct client mutation of journal lines after the parent entry is posted.
create or replace function public.guard_posted_journal_line_mutation()
returns trigger language plpgsql set search_path = ''
as $$
declare v_status text;
begin
  select status into v_status from public.journal_entries
   where id = coalesce(new.journal_entry_id,old.journal_entry_id);
  if v_status in ('posted','reversed') then
    raise exception 'Posted journal entries are immutable; create a reversal or adjustment.';
  end if;
  return coalesce(new,old);
end;
$$;
create trigger journal_lines_guard_posted
 before insert or update or delete on public.journal_entry_lines
 for each row execute function public.guard_posted_journal_line_mutation();

-- Posting is a server-side operation: validate period, balanced base currency totals and non-empty lines.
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
   from public.journal_entries where id = p_entry_id for update;
  if v_workspace is null then raise exception 'Journal entry not found'; end if;
  if not public.has_workspace_role(v_workspace,array['owner','admin','manager']) then
    raise exception 'Insufficient workspace permissions';
  end if;
  if v_status <> 'draft' then raise exception 'Only draft journal entries can be posted'; end if;

  select ap.status into v_period_status
   from public.journal_entries je
   join public.accounting_periods ap on ap.id=je.period_id and ap.workspace_id=je.workspace_id
   where je.id=p_entry_id;
  if v_period_status <> 'open' then raise exception 'Accounting period is not open'; end if;

  select count(*),coalesce(sum(base_debit),0),coalesce(sum(base_credit),0)
   into v_count,v_debits,v_credits
   from public.journal_entry_lines where journal_entry_id=p_entry_id;
  if v_count < 2 then raise exception 'A journal entry requires at least two lines'; end if;
  if round(v_debits,4) <> round(v_credits,4) then
    raise exception 'Journal entry is not balanced: debits %, credits %',v_debits,v_credits;
  end if;

  update public.journal_entries
   set status='posted',posted_at=now(),posted_by=(select auth.uid()),updated_at=now()
   where id=p_entry_id;
end;
$$;
revoke all on function public.post_journal_entry(uuid) from public;
grant execute on function public.post_journal_entry(uuid) to authenticated;

-- No data is automatically converted or classified by this migration.
