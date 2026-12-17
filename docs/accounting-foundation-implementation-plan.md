# BizPoint Accounting Foundation — Implementation Plan

**Status:** Implemented on feature branch for review; not applied to Supabase  
**Scope:** Manufacturing, retail/trading and services; management accounting foundation  
**Migrations:** 202612170001, 202612170002, 202612170003

## Decisions encoded

- Management accounting scope with a double-entry-capable journal foundation.
- FIFO and perpetual moving weighted average inventory valuation options.
- Assisted cost classification with review state and audit fields.
- Both structured operational documents and existing/manual financial entries.
- Multi-currency source amounts, stored exchange rates and base-currency values.
- Workspace-scoped records with RLS policies based on existing workspace helpers.
- Reproducible calculation snapshots.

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

## Important implementation boundaries

The migrations establish data structures and access boundaries. They do not yet implement complete accounting workflows or calculation algorithms. In particular, the following still require application/domain-service work and integration tests:

- Posting sales and purchase documents into balanced journal entries.
- Payment allocation validation and outstanding balance calculations.
- FIFO and moving weighted average allocation/recalculation algorithms.
- Manufacturing WIP and overhead absorption.
- Service labour rate calculation and project profitability.
- Exchange-rate selection, rounding and realized/unrealized FX treatment.
- Cost classification suggestion rules and approval UI.
- Reversal workflows, period closing and immutable audit-event generation.
- Multi-product weighted-average contribution and CVP calculations.

Do not expose draft documents as posted financial results. Do not convert old transactions into detailed operational records unless the missing detail is supplied.

## Safety and rollout

1. Create a disposable Supabase project or local Supabase database.
2. Apply the existing workspace migration first, then the three migrations above.
3. Run `supabase test db` with the pgTAP smoke tests.
4. Add integration tests for RLS using at least two workspaces and each workspace role.
5. Test posting, reversal, inventory costing and currency conversion against hand-calculated fixtures.
6. Inspect query plans and add indexes based on real query patterns.
7. Back up production before any approved deployment.
8. Apply migrations to production only after explicit review and approval.

## Known follow-up review items

- Verify that every workspace role can perform only its intended operation; the initial policies are deliberately conservative.
- Add stronger cross-workspace composite foreign keys to any remaining source references.
- Restrict direct journal status updates and route posting/reversal through trusted RPCs only.
- Validate document totals server-side from line items rather than trusting client-supplied totals.
- Enforce payment allocation totals and currency consistency.
- Enforce inventory movement posting and prevent negative stock by default.
- Add append-only audit events for financial state transitions.
- Decide whether multiple legal entities per workspace should be enabled in the first production release.

## Current status

The work is committed to `feat/accounting-foundation-v1`. It is not merged to `main`, not deployed, and no Supabase SQL has been executed.
