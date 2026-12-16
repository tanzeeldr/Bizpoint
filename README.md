# BizPoint — CVP & Break-Even Simulator (MVP starter)

A small Next.js application with a live single-product Cost-Volume-Profit model, an API endpoint, and an optional Supabase schema prepared for persistence and user-owned scenarios.

## Requirements
- Node.js 18.17+ (Node 20 LTS recommended)
- npm

## Run locally
```bash
npm install
npm run dev
```
Open http://localhost:3000.

## Included
- Responsive dashboard UI
- Editable business assumptions and currency display
- Contribution, contribution margin ratio, break-even units/revenue, expected operating profit, target-profit units and margin of safety
- Server-side POST endpoint at `/api/analyze`
- CVP calculation module shared by frontend and API
- Supabase SQL schema with row-level security policies for a future persistence/auth integration

## Current MVP boundaries
- Inputs are held in browser state; scenarios are not yet saved.
- Currency selection changes formatting only; no FX conversion is performed.
- Industry selection is currently a label, not a distinct costing template.
- Single-product CVP model only; multi-product sales mix, tax, financing, inventory changes and production-vs-sales differences are not included.
- No authentication or live Supabase connection is configured yet. Apply `supabase/schema.sql` after creating a Supabase project, then wire credentials and auth in the next implementation pass.

## Calculation assumptions
Contribution per unit = selling price − variable cost per unit.
Break-even units = fixed costs ÷ contribution per unit.
Break-even revenue = fixed costs ÷ contribution margin ratio.
Target-profit units = (fixed costs + target profit) ÷ contribution per unit.
Operating profit = (selling price × units) − (variable cost × units) − fixed costs.

The app rounds displayed unit thresholds up to the next whole unit, while retaining unrounded values in calculations.

## Deployment
The GitHub repository is connected to the Vercel project `bizpoint`. Commits pushed to the configured production branch (`main`) should trigger a Vercel deployment automatically.
