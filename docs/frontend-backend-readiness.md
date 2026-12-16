# BizPoint frontend-to-backend readiness

Status: preparation baseline; no production authentication or persistence is enabled yet.

## Product and architecture principles
- Support multiple users per business workspace and multiple workspaces per user.
- Enforce tenant isolation in PostgreSQL Row Level Security and server-side authorization.
- Keep financial calculations in reusable domain modules; do not duplicate rules in UI components or route handlers.
- Store money in fixed-precision numeric columns with an explicit ISO 4217 currency code.
- Keep business records, scenario inputs and calculated outputs distinguishable. Store calculation version and timestamps when results are persisted.
- Avoid premature microservices, queues, replicas and caching until measured requirements justify them.

## Frontend module mapping

| Frontend area | Data required | Planned API capabilities | Notes / outstanding work |
|---|---|---|---|
| Authentication | Supabase auth user, profile | sign up, sign in, sign out, password reset, session | Authentication UI is not implemented in this frontend milestone; Supabase Auth remains a later backend milestone. |
| Business onboarding | workspace, business profile, membership | create workspace, update business, list memberships | Registration and workspace creation must be one controlled flow. |
| Overview | selected workspace, reporting period, aggregated financial data | dashboard summary, time-series metrics | Overview now uses an explicit empty state until real business data is connected. |
| Business profile | business identity, country, industry, size, financial year | read/update business profile | Consolidate duplicated fields and uncontrolled inputs. |
| Workspace settings | currency, financial year, tax display defaults, assumptions | read/update workspace settings | Distinguish display preferences from accounting/tax configuration. |
| Products & services | catalogue items, units, prices, cost basis, status | list/create/update/archive items | Catalogue currently shows an empty state; create/edit/archive workflows remain to be implemented. |
| CVP analysis | scenario inputs, assumptions, calculation result | create/list/read/update/archive scenarios; calculate | Existing calculate endpoint is stateless. |
| Break-even analysis | CVP scenario or independent scenario | calculate/read scenario | Decide whether this is a view over CVP or a separate analysis type. |
| Budget & forecast | budget versions, periods, line items, assumptions | create/list/update budget; generate forecast | Budget module currently shows an empty state; period and version model is pending. |
| Financial management | revenue, direct costs, overheads, periods | aggregate financial summary | Do not label CVP estimates as actual accounting results. |
| Reports | report definitions/snapshots and source data | generate/export report | Reports module currently shows an empty state; generation and export are pending. |
| Team & permissions | memberships, roles, invitations | invite, accept, change role, revoke access | Enforce server-side and RLS permissions. |
| Search and notifications | searchable workspace records, notification events | search, list/mark notifications | Header controls are visual placeholders. |

## Core entity candidates
- profiles: application profile linked one-to-one with auth.users.
- workspaces: tenant boundary and workspace-level settings.
- workspace_members: user-to-workspace membership, role, invitation and status.
- business_profiles: business identity and operating attributes for a workspace.
- products_services: catalogue items with active/archive status.
- cvp_scenarios: named, versioned CVP assumptions scoped to a workspace and optionally a product/service.
- scenario_results: reproducible outputs, calculation version and timestamp.
- budgets: budget header, period, status and version.
- budget_line_items: categorized budget values by period.
- audit_events: actor, workspace, action, entity reference and timestamp.
- notifications: user-scoped notification state, added when workflows are defined.

The detailed proposed model, relationships, roles, RLS approach and open product decisions are documented in [Database Architecture Blueprint](./database-architecture-blueprint.md). This remains a proposal, not an executed schema. Final boundaries and relationships must be approved before migrations are applied.

## API conventions
- Use resource-oriented routes and consistent JSON response/error shapes.
- Validate request bodies on the server.
- Derive the authenticated user from the verified Supabase session. Never trust client-supplied owner IDs.
- Verify workspace membership and role for every workspace-scoped operation.
- Paginate list endpoints and use stable sorting.
- Add idempotency protection where retries could create duplicate records.
- Keep secrets server-side. Never expose service-role keys to browser code.
- Rate-limit authentication-sensitive and expensive operations when infrastructure supports it.

## Database implementation status\n- Architecture blueprint approved by the product owner.\n- Initial workspace-based migration drafted in the migrations folder.\n- Legacy single-user `supabase/schema.sql` marked deprecated to prevent accidental use.\n- Migration not yet applied to Supabase; no live database changes have been made.\n\n## Frontend cleanup register
1. Replace sample identity and business labels with neutral preview labels — started.
2. Clearly label demo preview as sample data — started.
3. Prevent mock login/register forms from claiming to authenticate or save accounts — started.
4. Replace illustrative KPI deltas, chart values and product rows with real API data or explicit empty/loading states before production.
5. Remove dead controls or implement actions: search, notifications, help, report export, filters, product editing and save actions.
6. Consolidate duplicated business profile/settings fields and controlled form state.
7. Add loading, empty, validation, error and success states to every data-backed screen.
8. Add keyboard accessibility, focus states, responsive checks and browser QA.

## Release gates
- Supabase migrations reviewed and applied to the intended project.
- RLS tests prove users cannot access another workspace's data.
- Authentication, email verification, password recovery and session expiry tested.
- API authorization and validation tests pass.
- No illustrative demo data or fabricated KPI comparisons presented as real results.
- Build, lint, unit tests and end-to-end smoke tests pass.
- Vercel environment variables configured without secrets committed to GitHub.