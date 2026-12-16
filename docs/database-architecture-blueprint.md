# BizPoint Database Architecture Blueprint

**Status:** Proposed architecture — review required  
**Version:** 1.0  
**Implementation status:** Not applied to Supabase. This document is a design proposal, not an executable migration.

## 1. Architecture decisions

### 1.1 Workspace is the tenant boundary

- A user authenticates through Supabase Auth.
- A user can create or join multiple workspaces.
- A workspace can have multiple users.
- Every workspace-owned record carries a `workspace_id` directly or is reachable through a parent record that carries it.
- PostgreSQL Row Level Security (RLS) and server-side authorization enforce workspace isolation.
- The browser never supplies a trusted owner ID. The server derives the user from the verified Supabase session.

This supports agencies, business groups, founders with multiple ventures, and teams without requiring a separate database per customer.

### 1.2 Workspace and business profile are different concepts

A workspace is the collaboration and access boundary. A business profile describes the business operating inside it.

Initial product scope can support one primary business profile per workspace, while the proposed relationship allows more than one profile later for multiple legal entities or business units. Branches and locations can be added as a separate capability when requirements are defined.

### 1.3 Financial data must be trustworthy

- Store money using PostgreSQL `numeric`, never floating-point columns.
- Store an ISO 4217 currency code with monetary records.
- Do not silently combine amounts in different currencies.
- Preserve original transaction values; any converted reporting value must also record the conversion rate, rate date and target currency.
- Distinguish actual recorded values from assumptions, budgets, forecasts and calculated results.
- Record who created or changed important records and when.
- Version saved analysis assumptions and calculation outputs so old results remain explainable.

### 1.4 Start with a modular monolith

Use one Supabase PostgreSQL database, Supabase Auth, and the existing Next.js application/API layer. Organize code by domain. Do not introduce microservices, queues, event streaming or read replicas until measured scale or operational needs justify them.

## 2. User roles and permissions

Membership role is scoped to a workspace. A user may be Owner in one workspace and Viewer in another.

| Capability | Owner | Admin | Manager | Analyst | Viewer |
|---|---:|---:|---:|---:|---:|
| View workspace data | Yes | Yes | Yes | Yes | Yes |
| Edit business profile and workspace settings | Yes | Yes | Limited | No | No |
| Invite users / manage membership | Yes | Yes* | No | No | No |
| Change roles / remove members | Yes | Limited* | No | No | No |
| Manage products and services | Yes | Yes | Yes | No | No |
| Create/edit actual financial records | Yes | Yes | Yes | No | No |
| Create/edit CVP and break-even scenarios | Yes | Yes | Yes | Yes | No |
| Create/edit budgets and forecasts | Yes | Yes | Yes | Yes | No |
| Generate and view reports | Yes | Yes | Yes | Yes | Yes |
| Delete workspace / transfer ownership | Yes | No | No | No | No |

`*` Admin permissions must never permit removing or demoting the Owner, transferring ownership, or deleting the workspace. Those remain Owner-only operations. The exact permission granularity can be refined before implementation.

Recommended role intent:
- **Owner:** Full control, billing/ownership decisions, workspace deletion and ownership transfer.
- **Admin:** Operational administration and member management, without ownership powers.
- **Manager:** Manage day-to-day business records and planning.
- **Analyst:** Create and maintain analytical scenarios, budgets and forecasts; read source data.
- **Viewer:** Read-only access to permitted workspace information and reports.

Enforce permissions on the server and in RLS. Hiding a button in the UI is not an authorization control.

## 3. Proposed entity model

### Identity and access

| Table | Purpose | Important fields / constraints |
|---|---|---|
| `profiles` | App profile linked to Supabase Auth | `user_id` PK/FK to `auth.users.id`, display name, avatar URL, timestamps |
| `workspaces` | Tenant and collaboration boundary | UUID PK, name, slug, created_by, default currency, timezone, status, timestamps |
| `workspace_members` | User-to-workspace membership | workspace_id, user_id, role, membership status, joined_at; unique(workspace_id,user_id) |
| `workspace_invitations` | Pending invitations | workspace_id, normalized email, role, token hash, invited_by, expiry, accepted_at, revoked_at |

Supabase Auth owns credentials, password hashes, email verification and sessions. Do not create a separate password table. Profile rows should be provisioned safely when an auth user is created or first enters the app.

### Business setup

| Table | Purpose | Important fields / constraints |
|---|---|---|
| `business_profiles` | Business identity and operating context | workspace_id, name, industry, legal structure, stage, size, country, tax identifiers only if required, financial year start, base currency |
| `workspace_settings` | Workspace-wide preferences | workspace_id unique, reporting currency, timezone, date/number formats, tax display preference, default reporting period |
| `business_locations` | Optional branches/locations | business_profile_id, name, address fields, country, timezone, status |

Do not collect sensitive tax or registration information unless a defined feature needs it. Apply stricter access rules if such fields are later introduced.

### Products and services

| Table | Purpose | Important fields / constraints |
|---|---|---|
| `products_services` | Catalogue items | workspace_id, business_profile_id, name, item_type, SKU, description, unit, currency, selling_price, default_variable_cost, status, archived_at |

Prices and costs are defaults for planning. They are not proof of a sale or expense. Actual financial activity is stored separately.

### Actual financial records (management reporting scope)

| Table | Purpose | Important fields / constraints |
|---|---|---|
| `financial_categories` | Revenue/expense classification | workspace_id, name, category_type, parent_id, active |
| `financial_transactions` | Recorded management-level income/expense entries | workspace_id, business_profile_id, category_id, product_id nullable, transaction_type, transaction_date, amount, currency, description, status, created_by |
| `transaction_attachments` | Optional supporting documents | workspace_id, transaction_id, storage object path, file metadata, uploaded_by |

This is a management reporting data model, not a full double-entry accounting ledger. If BizPoint later needs journals, chart of accounts, receivables/payables, inventory valuation, tax returns or statutory accounting, design that as a separately scoped accounting domain rather than implying this transaction table provides it.

### CVP and break-even analysis

| Table | Purpose | Important fields / constraints |
|---|---|---|
| `cvp_scenarios` | Named analysis scenario | workspace_id, business_profile_id nullable, name, description, currency, fixed_costs, target_profit, period, status, created_by |
| `cvp_scenario_items` | One or more products/services in a scenario | scenario_id, product_id nullable, label, selling_price, variable_cost_per_unit, expected_units, sales_mix_weight |
| `cvp_scenario_runs` | Immutable calculation result | scenario_id, scenario_version, calculation_version, inputs_snapshot JSONB, outputs JSONB, run_at, run_by |

The scenario-items design supports a single-product case now and a multi-product sales-mix model later. Validate that prices/costs/units are in permitted ranges and that sales-mix weights are valid for the chosen calculation method.

Break-even can initially be a view/workflow over the same CVP scenario and calculation engine. Do not duplicate the underlying assumptions in a second table until a distinct break-even requirement justifies it.

### Budgets and forecasts

| Table | Purpose | Important fields / constraints |
|---|---|---|
| `budgets` | Budget header and version | workspace_id, business_profile_id nullable, name, fiscal_period_start, fiscal_period_end, currency, version_number, status, created_by |
| `budget_line_items` | Planned values by category and period | budget_id, category_id, period_start, amount, notes |
| `forecast_runs` | Forecast execution and assumptions | workspace_id, budget_id nullable, name, method, assumptions JSONB, calculation_version, created_by, run_at |
| `forecast_values` | Forecast outputs by period and metric | forecast_run_id, period_start, metric_key, amount, currency |

A revised budget should create a new version or a controlled revision, not silently overwrite a previously approved budget. Actual-versus-budget reporting compares financial transactions with budget line items over aligned periods and currencies.

### Reporting, governance and support

| Table | Purpose | Important fields / constraints |
|---|---|---|
| `saved_reports` | Saved report definitions or snapshots | workspace_id, report_type, name, filters JSONB, snapshot JSONB nullable, generated_by, generated_at |
| `audit_events` | Security and business audit trail | workspace_id, actor_user_id, action, entity_type, entity_id, metadata JSONB, occurred_at |
| `notifications` | User-scoped workspace notifications | workspace_id, recipient_user_id, type, payload JSONB, read_at, created_at |

Audit events should be append-only for application roles. Avoid putting passwords, access tokens, invitation secrets or unnecessary sensitive data in audit metadata.

## 4. Relationship map

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : has
  AUTH_USERS ||--o{ WORKSPACE_MEMBERS : joins
  WORKSPACES ||--o{ WORKSPACE_MEMBERS : contains
  WORKSPACES ||--o{ WORKSPACE_INVITATIONS : invites
  WORKSPACES ||--o{ BUSINESS_PROFILES : operates
  WORKSPACES ||--|| WORKSPACE_SETTINGS : configures
  BUSINESS_PROFILES ||--o{ BUSINESS_LOCATIONS : has
  WORKSPACES ||--o{ PRODUCTS_SERVICES : catalogues
  BUSINESS_PROFILES ||--o{ PRODUCTS_SERVICES : offers
  WORKSPACES ||--o{ FINANCIAL_CATEGORIES : defines
  WORKSPACES ||--o{ FINANCIAL_TRANSACTIONS : records
  FINANCIAL_CATEGORIES ||--o{ FINANCIAL_TRANSACTIONS : classifies
  PRODUCTS_SERVICES o|--o{ FINANCIAL_TRANSACTIONS : relates
  WORKSPACES ||--o{ CVP_SCENARIOS : owns
  CVP_SCENARIOS ||--|{ CVP_SCENARIO_ITEMS : contains
  CVP_SCENARIOS ||--o{ CVP_SCENARIO_RUNS : calculates
  WORKSPACES ||--o{ BUDGETS : plans
  BUDGETS ||--|{ BUDGET_LINE_ITEMS : contains
  BUDGETS o|--o{ FORECAST_RUNS : informs
  FORECAST_RUNS ||--|{ FORECAST_VALUES : produces
  WORKSPACES ||--o{ SAVED_REPORTS : stores
  WORKSPACES ||--o{ AUDIT_EVENTS : records
  WORKSPACES ||--o{ NOTIFICATIONS : sends
```

All workspace-scoped child records must be protected by a consistent workspace ownership check. Where a child has only a parent ID, ensure the parent relationship cannot be changed to a record in another workspace.

## 5. Data integrity and database conventions

- Primary keys: UUID generated by PostgreSQL.
- Timestamps: `timestamptz`; store UTC and format for the user's timezone.
- Money: `numeric(20,4)` as a practical initial precision, with explicit currency code. Confirm required precision and rounding policy before migrations.
- Currency codes: validate against ISO 4217 in application logic and/or a reference table.
- Quantities: `numeric` with defined precision based on unit type; do not assume all quantities are whole numbers.
- Status values: use constrained text or PostgreSQL enums only where the set is stable.
- Deletion: prefer archive/soft-delete for business records; use cascading deletion only where lifecycle and retention requirements are clear.
- Foreign keys: index child foreign-key columns used for joins and RLS checks.
- Uniqueness: normalize emails before enforcing uniqueness; scope business names/SKUs according to product requirements.
- Concurrency: use updated_at/version checks for editable scenarios and budgets to prevent silent overwrites.
- Idempotency: add request idempotency keys for operations where client retries could create duplicates.

## 6. RLS and security design

### Policy pattern

1. Enable RLS on every table exposed through Supabase's API.
2. Use a small set of reviewed helper functions such as `is_workspace_member(workspace_id)` and `has_workspace_role(workspace_id, allowed_roles)`.
3. Helper functions must be carefully written with a fixed `search_path`, minimal privileges and no user-controlled dynamic SQL. Avoid recursive RLS policies on `workspace_members`.
4. Every select/insert/update/delete policy must check workspace membership and the required role.
5. Invitations require a separate secure acceptance flow. A user must not be able to enumerate or claim arbitrary invitation tokens.
6. Storage buckets for transaction attachments must use workspace-aware policies and private access.
7. Service-role keys must remain server-side and must never be included in browser bundles or committed to GitHub.
8. Test cross-workspace access explicitly, including guessed UUIDs, nested child records, exports and storage URLs.

### Minimum security tests

- User A cannot read, update or delete User B's workspace or records.
- A Viewer cannot mutate data even by calling APIs directly.
- An Analyst cannot edit business profile, catalogue or actual transaction records.
- An Admin cannot transfer ownership or delete the workspace.
- A removed member loses access immediately.
- An invitation cannot be accepted by an unrelated account or after expiry/revocation.
- A child record cannot be attached to a parent in a different workspace.
- Private attachments cannot be fetched by non-members.

RLS is the database safety net, not a replacement for server-side validation and authorization.

## 7. API/domain boundaries

Keep Next.js route handlers thin. Put validation, authorization and business rules in domain/service modules.

| Domain | Initial API operations |
|---|---|
| Auth | sign up, sign in, sign out, refresh session, verify email, reset password |
| Workspaces | create, list memberships, get current workspace, update, switch workspace |
| Members | list, invite, accept, change role, remove |
| Business | create/read/update business profile and locations |
| Catalogue | list/create/update/archive products and services |
| Financials | list/create/update/archive income and expense entries; category management |
| CVP | create/list/read/update/archive scenario; calculate and persist run |
| Budgets | create/version/list/read/update budget and line items |
| Forecasts | generate/list/read forecast runs |
| Reports | generate, save snapshot, export |
| Settings | read/update workspace and user preferences |

Use consistent response envelopes, server-side schema validation, pagination, stable sorting, clear error codes and request IDs. Derive user identity from the verified session, never from a client-supplied `user_id`.

## 8. Frontend-to-data mapping

| BizPoint screen | Initial data source | Empty state ends when |
|---|---|---|
| Overview | workspace summary aggregation | Business profile and sufficient financial/planning records exist |
| Business profile | business_profiles | Profile is created |
| Products & services | products_services | First active catalogue item is created |
| CVP analysis | cvp_scenarios and scenario runs | First scenario is saved |
| Break-even | CVP scenario calculation | A valid scenario exists |
| Budget & forecast | budgets, line items, forecast runs | First budget is saved |
| Reports | saved_reports and report generation | A report is generated/saved |
| Workspace settings | workspace_settings and memberships | Workspace is created |
| Settings | profile and user preferences | User profile/preferences are available |

Dashboard cards must state whether a value is actual, budgeted, forecast or modeled. Do not mix these categories without clear labels.

## 9. Important product decisions to settle before migrations

1. **Workspace creation:** Create a default workspace during signup, or require an onboarding step before workspace creation?
2. **Business profiles:** One primary business per workspace at launch, or multiple profiles from day one?
3. **Financial scope:** Management-level income/expense tracking only for the first release, or full accounting capabilities?
4. **Multi-currency:** Allow transactions in multiple currencies at launch, or require one workspace currency initially?
5. **CVP sales mix:** Launch with single-product scenarios and add multi-product later, or include weighted sales mix in the first schema?
6. **Budgets:** Monthly only initially, or monthly, quarterly and annual periods?
7. **Approvals:** Are budget approval and transaction approval workflows required in the first release?
8. **Invitations:** Which roles can invite users, and should invitations be restricted to an allowed email domain?

Recommended practical launch defaults: one primary business profile per workspace while preserving a one-to-many schema; management-level financial records rather than full accounting; one workspace reporting currency with explicit transaction currency; monthly budgets with flexible period dates; CVP schema capable of multiple scenario items; no approval workflow until confirmed.

## 9.1 Adopted baseline assumptions for the first implementation

The following defaults are used to draft the first migration baseline. They remain revisable before production use:

- One primary business profile per workspace at launch; schema allows additional profiles later.
- Management-level income/expense tracking, not a full double-entry accounting ledger.
- Workspace reporting currency plus explicit currency on financial records; no implicit FX conversion.
- CVP tables support multiple scenario items and sales-mix weights from the start.
- Flexible budget start/end dates support monthly, quarterly and annual periods.
- No transaction or budget approval workflow in the first release; budget status includes an optional approved value for future use.
- Owner and Admin can issue invitations; ownership transfer and workspace deletion remain Owner-only.

## 10. Implementation sequence after approval

1. Confirm product decisions in Section 9 and role permissions.
2. Finalize ERD, constraints, indexes, retention and deletion rules.
3. Write migrations in dependency order; do not run the current legacy starter schema as-is.
4. Implement Supabase Auth, profile provisioning, workspace creation and membership flows.
5. Implement and test RLS before exposing data to the frontend.
6. Add business profile, catalogue and financial record APIs.
7. Add CVP scenarios and versioned calculation runs.
8. Add budgets, forecasts, reporting and audit events.
9. Connect the empty-state frontend to real loading, empty, error and populated states.
10. Run automated authorization, calculation, integration and end-to-end tests before production release.

## 11. Existing schema warning

The current `supabase/schema.sql` is an early starter schema based on a single-user `businesses.user_id` ownership model and a minimal CVP table. It does not implement the workspace membership model, role system or the broader data domains described here. **Do not apply it as the production schema.** Replace it with reviewed, ordered migrations after this blueprint is approved.

## 12. Approval checklist

- [ ] Workspace-based multi-tenant model approved
- [ ] Role and permission matrix approved
- [ ] Business profile cardinality approved
- [ ] Financial scope approved
- [ ] Multi-currency policy approved
- [ ] CVP single/multi-product scope approved
- [ ] Budget periods and versioning approved
- [ ] Invitation and approval workflows approved
- [ ] ERD and deletion/retention rules approved

No database migrations should be applied until these decisions are confirmed.
