-- Atomic first-workspace creation for authenticated users.
-- Apply after 202612160001_initial_workspace_schema.sql.
-- This function is SECURITY DEFINER so it can create the workspace and its first Owner
-- membership in one transaction without exposing direct workspace/member inserts.

create or replace function public.create_workspace_with_owner(
  p_name text,
  p_default_currency text default 'PKR',
  p_timezone text default 'Asia/Karachi'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_workspace_id uuid;
  v_name text := trim(coalesce(p_name, ''));
  v_currency text := upper(trim(coalesce(p_default_currency, 'PKR')));
  v_timezone text := trim(coalesce(p_timezone, 'Asia/Karachi'));
  v_slug text;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if length(v_name) < 1 or length(v_name) > 120 then
    raise exception 'Workspace name must be between 1 and 120 characters' using errcode = '22023';
  end if;

  if v_currency !~ '^[A-Z]{3}$' then
    raise exception 'Currency must be a three-letter ISO-style code' using errcode = '22023';
  end if;

  if length(v_timezone) < 1 or length(v_timezone) > 100 then
    raise exception 'Timezone is invalid' using errcode = '22023';
  end if;

  v_slug := trim(both '-' from regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  if v_slug = '' then v_slug := 'workspace'; end if;
  v_slug := left(v_slug, 80) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);

  insert into public.workspaces (name, slug, default_currency, timezone, created_by)
  values (v_name, v_slug, v_currency, v_timezone, v_user_id)
  returning id into v_workspace_id;

  insert into public.workspace_members (workspace_id, user_id, role, status)
  values (v_workspace_id, v_user_id, 'owner', 'active');

  insert into public.workspace_settings (workspace_id, reporting_currency, timezone)
  values (v_workspace_id, v_currency, v_timezone);

  return v_workspace_id;
end;
$$;

revoke all on function public.create_workspace_with_owner(text, text, text) from public;
grant execute on function public.create_workspace_with_owner(text, text, text) to authenticated;

-- Return only the signed-in user's active workspace memberships.
create or replace function public.get_my_workspaces()
returns table (workspace_id uuid, workspace_name text, member_role text)
language sql
stable
security definer
set search_path = ''
as $$
  select w.id, w.name, wm.role
  from public.workspace_members wm
  join public.workspaces w on w.id = wm.workspace_id
  where wm.user_id = auth.uid()
    and wm.status = 'active'
    and w.status = 'active'
  order by w.created_at asc;
$$;

revoke all on function public.get_my_workspaces() from public;
grant execute on function public.get_my_workspaces() to authenticated;
