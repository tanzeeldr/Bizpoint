-- BizPoint accounting foundation hardening
-- Composite tenant-safe references and controlled journal state transitions.

-- Add composite keys so cross-workspace references cannot be created through child rows.
alter table public.inventory_movements
  add constraint inventory_movements_id_workspace_uq unique(id,workspace_id);
alter table public.cost_components
  add constraint cost_components_id_workspace_uq unique(id,workspace_id);
alter table public.cost_allocation_rules
  add constraint cost_allocation_rules_id_workspace_uq unique(id,workspace_id);
alter table public.calculation_runs
  add constraint calculation_runs_id_workspace_uq unique(id,workspace_id);

alter table public.inventory_cost_layers
  drop constraint if exists inventory_cost_layers_receipt_movement_id_fkey;
alter table public.inventory_cost_layers
  add constraint inventory_cost_layers_receipt_movement_fk
  foreign key(receipt_movement_id,workspace_id)
  references public.inventory_movements(id,workspace_id);

alter table public.production_consumptions
  drop constraint if exists production_consumptions_inventory_movement_id_fkey;
alter table public.production_consumptions
  add constraint production_consumptions_inventory_movement_fk
  foreign key(inventory_movement_id,workspace_id)
  references public.inventory_movements(id,workspace_id);

alter table public.cost_allocations
  drop constraint if exists cost_allocations_allocation_rule_id_fkey;
alter table public.cost_allocations
  add constraint cost_allocations_rule_workspace_fk
  foreign key(allocation_rule_id,workspace_id)
  references public.cost_allocation_rules(id,workspace_id);

alter table public.cost_allocations
  drop constraint if exists cost_allocations_calculation_run_id_fkey;
alter table public.cost_allocations
  add constraint cost_allocations_run_workspace_fk
  foreign key(calculation_run_id,workspace_id)
  references public.calculation_runs(id,workspace_id);

alter table public.cost_allocations
  drop constraint if exists cost_allocations_source_cost_component_id_fkey;
alter table public.cost_allocations
  add constraint cost_allocations_component_workspace_fk
  foreign key(source_cost_component_id,workspace_id)
  references public.cost_components(id,workspace_id);

-- Journal entries may only be created as drafts. Posting/reversal must be performed
-- by a trusted, permission-checked database function.
create or replace function public.guard_journal_entry_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then
      raise exception 'Journal entries must be created as drafts and posted through the controlled operation.';
    end if;
    return new;
  end if;

  if old.status <> new.status and new.status in ('posted','reversed') then
    if current_setting('bizpoint.allow_journal_post',true) is distinct from 'on' then
      raise exception 'Use the controlled journal posting or reversal operation.';
    end if;
  end if;

  if old.status in ('posted','reversed') and
     (new.entry_date is distinct from old.entry_date or
      new.period_id is distinct from old.period_id or
      new.business_profile_id is distinct from old.business_profile_id or
      new.workspace_id is distinct from old.workspace_id) then
    raise exception 'Posted journal entries cannot be re-dated or moved.';
  end if;
  return new;
end;
$$;

drop trigger if exists journal_entries_guard_status on public.journal_entries;
create trigger journal_entries_guard_status
 before insert or update on public.journal_entries
 for each row execute function public.guard_journal_entry_status();

-- Restrict the journal posting function to authenticated users; the function checks
-- membership role and open period and validates balanced base-currency debit/credit totals.
revoke all on function public.post_journal_entry(uuid) from public;
grant execute on function public.post_journal_entry(uuid) to authenticated;
