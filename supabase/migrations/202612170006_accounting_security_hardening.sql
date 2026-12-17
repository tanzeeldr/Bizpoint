-- BizPoint accounting foundation security and trigger hardening.
-- Apply after migrations 001-005. No existing business or financial data is rewritten.

-- Exchange rates are global reference data. A normal authenticated user must not be
-- able to publish a rate that changes calculations for every workspace.
drop policy if exists exchange_rates_insert_member on public.exchange_rates;
revoke insert, update, delete on public.exchange_rates from public, anon, authenticated;

-- Return the correct trigger record explicitly for INSERT/UPDATE/DELETE operations.
-- This avoids relying on COALESCE over trigger pseudo-records during DELETE.
create or replace function public.guard_posted_journal_line_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_entry_id uuid;
  v_status text;
begin
  if tg_op = 'DELETE' then
    v_entry_id := old.journal_entry_id;
  else
    v_entry_id := new.journal_entry_id;
  end if;

  select status into v_status
    from public.journal_entries
   where id = v_entry_id;

  if v_status in ('posted','reversed') then
    raise exception 'Posted journal entries are immutable; create a reversal or adjustment.';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

-- Explicitly ensure the trigger exists once, including on environments where an
-- earlier deployment was manually repaired.
drop trigger if exists journal_lines_guard_posted on public.journal_entry_lines;
create trigger journal_lines_guard_posted
 before insert or update or delete on public.journal_entry_lines
 for each row execute function public.guard_posted_journal_line_mutation();

