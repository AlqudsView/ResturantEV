-- Let every organization owner/admin create employees from the app.
-- This is a platform-level migration for the shared SaaS database, not per customer.

grant usage on schema public to authenticated, service_role;

grant select, insert, update on public.profiles to authenticated;
grant insert, delete on public.evaluations to authenticated;
grant execute on function public.refresh_team_report(uuid, uuid) to authenticated;

-- Keep service_role usable for server-only maintenance/auth workflows if earlier
-- migrations revoked public privileges from all roles.
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

drop policy if exists profiles_admin_insert_employee on public.profiles;
create policy profiles_admin_insert_employee on public.profiles
for insert
with check (
  public.is_platform_owner()
  or (
    public.current_profile_role() in ('org_owner', 'admin')
    and organization_id = public.current_organization_id()
    and role = 'employee'
  )
);

drop policy if exists evaluations_admin_insert on public.evaluations;
create policy evaluations_admin_insert on public.evaluations
for insert
with check (
  public.is_admin_for_org(organization_id, branch_id)
  and exists (
    select 1
    from public.employees emp
    where emp.id = employee_id
      and emp.organization_id = evaluations.organization_id
      and emp.branch_id = evaluations.branch_id
      and emp.position_id = evaluations.position_id
      and emp.active = true
      and emp.status = 'active'
  )
  and exists (
    select 1
    from public.evaluation_cycles cycle
    where cycle.id = cycle_id
      and cycle.organization_id = evaluations.organization_id
      and cycle.status = 'active'
      and (cycle.branch_id is null or cycle.branch_id = evaluations.branch_id)
      and (cycle.position_id is null or cycle.position_id = evaluations.position_id)
  )
);

drop policy if exists evaluations_admin_delete_unsubmitted on public.evaluations;
create policy evaluations_admin_delete_unsubmitted on public.evaluations
for delete
using (
  status <> 'submitted'
  and public.is_admin_for_org(organization_id, branch_id)
);

