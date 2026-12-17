# BizPoint Accounting Foundation — Implementation Plan

**Status:** Implemented on feature branch for review; not applied to Supabase  
**Scope:** Manufacturing, retail/trading and services; management accounting foundation  
**Migrations:** 202612170001–202612170005

## Decisions encoded

- Management accounting scope with a double-entry-capable journal foundation.
- FIFO and perpetual moving weighted average inventory valuation options.
- Assisted cost classification with review state and audit fields.
- Both structured operational documents and existing/manual financial entries.
- Multi-currency source amounts, stored exchange rates and base-currency values.
- Workspace-scoped records with RLS policies based on existing workspace helpers.
- Reproducible calculation snapshots.
- Additive compatibility fields for the existing BizPoint business, catalogue, category, transaction and budget records.

## Migration order

1. `202612170001_accounting_foundation.sql`
   - Currency reference and exchange-rate history.
   - Accounting periods and chart of accounts.
   - Journal headers and lines with a controlled posting RPC.
   - Customers, suppliers, sales/purchase documents and lines.
   - Expenses, payments, allocations and manual financial entries.
   - Cost classification review records and calculation runs.
2. `202612170002_industry_costing_extensions.sql`
   - Employees and time capture.
   - Inventory valuation settings, movements, FIFO cost layers and valuation runs.
   - Bills of materials, production orders, consumption, labour and overhead.
   - Projects, service delivery and cost allocation models.
   - Product/service cost snapshots.
3. `202612170003_legacy_compatibility.sql`
   - Additive fields on existing business profiles, catalogue, categories, transactions and budgets.
   - No legacy rows are rewritten or deleted.
4. `202612170004_accounting_integrity_hardening.sql`
   - Composite workspace-safe references for inventory and cost allocations.
   - Journal headers can only be created as drafts; posting uses a validated RPC.
5. `202612170005_operational_integrity_fixes.sql`
   - Tenant-safe location foreign key and query indexes.

## Important implementation boundaries

The migrations establish data structures and access boundaries. A first authenticated calculation API and interactive Accounting Workbench are now included. The workbench performs calculations but does not yet persist the inputs/results as ledger postings. In particular, the following still require application/domain-service work and integration tests:

- Posting sales and purchase documents into balanced journal entries.
- Payment allocation validation and outstanding balance calculations.
- FIFO and moving weighted average allocation/recalculation algorithms.
- Manufacturing WIP and overhead absorption.
- Service labour rate calculation and project profitability.
- Exchange-rate selection, rounding and realized/unrealized FX treatment.
- Cost classification suggestion rules and approval UI.
- Reversal workflows, period closing and immutable audit-event generation.
- Multi-product weighted-average contribution and CVP calculations.

### Implemented calculation workbench

- `POST /api/accounting/calculate` is authenticated with the Supabase server session.
- `cvp`: weighted-average multi-product contribution, break-even and target-profit analysis.
- `inventory`: FIFO and perpetual moving weighted-average valuation, including negative-stock protection.
- `manufacturing`: material, direct labour, variable overhead and fixed overhead unit cost.
- `service_project`: project revenue, labour, direct cost, overhead, operating profit and margins.
- `classify_cost`: conservative rule-based classification suggestion; not an automatic accounting decision.
- `/accounting` provides an interactive calculation workbench linked from the main sidebar.
- Starter values in the workbench are illustrative and must be replaced with actual business inputs.
- Calculations are currently on-demand and are not persisted to the new tables or posted to the ledger.
- Server-side recomputation of document totals from their lines.
- Inventory movement posting and prevention of negative stock.

Do not expose draft documents as posted financial results. Do not convert old transactions into detailed operational records unless the missing detail is supplied.

## Safety and rollout

1. Create a disposable Supabase project or local Supabase database.
2. Apply the existing workspace migration first, then migrations 001–004 in order.
3. Run `supabase test db` with the pgTAP smoke tests.
4. Add integration tests for RLS using at least two workspaces and each workspace role.
5. Test posting, reversal, inventory costing and currency conversion against hand-calculated fixtures.
6. Inspect query plans and add indexes based on real query patterns.
7. Back up production before any approved deployment.
8. Apply migrations to production only after explicit review and approval.

## Known follow-up review items

- Validate role-by-role RLS behaviour; initial write policies intentionally permit Owner/Admin/Manager for core records.
- Add server-side document posting and reversal operations.
- Enforce payment allocation totals, direction and currency consistency.
- Implement inventory movement posting and negative-stock prevention.
- Implement FIFO and moving weighted average algorithms, including backdated receipt recalculation.
- Implement manufacturing WIP and overhead absorption.
- Implement service costing and project profitability.
- Add append-only audit events for financial state transitions.
- Decide whether multiple legal entities per workspace should be enabled in the first production release.
- Review exchange-rate policy, FX gain/loss treatment and rounding by currency.

## Current status

The work is committed to `feat/accounting-foundation-v1`. It is not merged to `main`, not deployed to production, and no Supabase SQL has been executed. The pgTAP file is a schema smoke-test starter; a passing result has not yet been observed. The calculation API/workbench is implemented in code but has not yet passed a Vercel build or live authenticated test.
