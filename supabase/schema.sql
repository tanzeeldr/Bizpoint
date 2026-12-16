-- Optional persistence layer for the next build iteration.
create extension if not exists "pgcrypto";
create table if not exists public.businesses (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 name text not null, industry text not null default 'Other', base_currency char(3) not null default 'PKR', created_at timestamptz not null default now()
);
create table if not exists public.cvp_scenarios (
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses(id) on delete cascade,
 name text not null default 'Base case', fixed_costs numeric(18,2) not null check(fixed_costs>=0),
 selling_price numeric(18,2) not null check(selling_price>0), variable_cost numeric(18,2) not null check(variable_cost>=0),
 expected_units numeric(18,2) not null default 0 check(expected_units>=0), target_profit numeric(18,2) not null default 0,
 created_at timestamptz not null default now(), check(selling_price>variable_cost)
);
alter table public.businesses enable row level security;
alter table public.cvp_scenarios enable row level security;
create policy "Users manage their own businesses" on public.businesses for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
create policy "Users manage scenarios for their businesses" on public.cvp_scenarios for all using (exists(select 1 from public.businesses b where b.id=business_id and b.user_id=auth.uid())) with check (exists(select 1 from public.businesses b where b.id=business_id and b.user_id=auth.uid()));
