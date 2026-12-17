-- Calculation history is an analytical workspace artifact, not a posted financial transaction.
-- Allow any active workspace member to save and view their own calculation runs.
drop policy if exists calculation_runs_insert_manager on public.calculation_runs;
create policy calculation_runs_insert_member on public.calculation_runs
 for insert to authenticated
 with check (public.is_workspace_member(workspace_id) and run_by = (select auth.uid()));

