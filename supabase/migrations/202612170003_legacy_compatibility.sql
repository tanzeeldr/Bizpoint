-- BizPoint accounting foundation compatibility layer
-- Connects the existing BizPoint workspace/business/catalogue model to the new domains.
-- No existing financial or demo rows are rewritten.

alter table public.business_profiles
  add column if not exists business_model text not null default 'services'
    check (business_model in ('manufacturing','retail_trading','services','hybrid')),
  add column if not exists inventory_enabled boolean not null default false,
  add column if not exists accounting_basis text not null default 'management'
    check (accounting_basis in ('management'));

alter table public.products_services
  add column if not exists tracks_inventory boolean not null default false,
  add column if not exists inventory_unit text not null default 'unit',
  add column if not exists is_manufactured boolean not null default false;

alter table public.financial_categories
  add column if not exists default_account_id uuid,
  add column if not exists default_cost_behaviour text not null default 'unknown'
    check(default_cost_behaviour in ('fixed','variable','mixed','step_fixed','unknown')),
  add column if not exists default_traceability text not null default 'unclassified'
    check(default_traceability in ('direct','indirect','shared','unclassified')),
  add column if not exists default_functional_area text not null default 'unclassified'
    check(default_functional_area in ('production','selling','administration','distribution','service_delivery','unclassified')),
  add column if not exists default_cost_treatment text not null default 'period_cost'
    check(default_cost_treatment in ('product_cost','period_cost','not_applicable'));

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname='financial_categories_default_account_fk'
  ) then
    alter table public.financial_categories
      add constraint financial_categories_default_account_fk
      foreign key(default_account_id,workspace_id)
      references public.accounts(id,workspace_id);
  end if;
end $$;

-- Existing transactions remain untouched. These optional columns enable richer capture
-- when the new operational transaction forms are introduced.
alter table public.financial_transactions
  add column if not exists quantity numeric(20,6),
  add column if not exists unit_price numeric(20,4),
  add column if not exists exchange_rate numeric(24,10),
  add column if not exists base_currency char(3),
  add column if not exists base_amount numeric(20,4),
  add column if not exists source_type text,
  add column if not exists source_record_id uuid,
  add column if not exists classification_review_status text
    check(classification_review_status in ('not_required','suggested','approved','overridden','rejected'));

alter table public.budgets
  add column if not exists business_period_id uuid;

do $$
begin
  if not exists (select 1 from pg_constraint where conname='budgets_business_period_fk') then
    alter table public.budgets
      add constraint budgets_business_period_fk
      foreign key(business_period_id,workspace_id)
      references public.accounting_periods(id,workspace_id);
  end if;
end $$;

-- Keep the legacy one-row financial transaction flow available during UI migration.
-- New operational forms should write the normalized document tables and later generate
-- journal entries through server-side posting functions.
