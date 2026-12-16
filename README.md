# BizPoint — business decision workspace

BizPoint is a Next.js frontend prototype for business and financial planning workflows. The current release is a UI/demo preview, not a production system.

## Current capabilities
- Responsive workspace shell and navigation.
- CVP calculation module and stateless POST endpoint at `/api/analyze`.
- Preview screens for business profile, products/services, financial management, break-even, budgeting, reports and workspace settings.
- Embedded sign-in, registration and password-recovery UI concepts.
- Frontend-to-backend readiness mapping in `docs/frontend-backend-readiness.md`.

## Important current limitations
- Supabase is not yet connected; no production database persistence exists.
- Sign-in, registration and password recovery are not implemented. The demo preview button only opens sample UI and does not authenticate anyone.
- Dashboard values, catalogue entries, charts and some settings are illustrative and must not be treated as actual business records.
- Some controls are visual placeholders or have incomplete interactions; see the readiness document.
- The CVP API validates and calculates one request but does not save scenarios.
- Currency selection formats values only; it does not perform foreign-exchange conversion.
- The current CVP model is single-product and does not cover multi-product sales mix, tax, financing, inventory changes or production-versus-sales differences.

## Local development
Requirements: Node.js 18.17+ (Node 20 LTS recommended) and npm.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Environment
Supabase environment variables are not active yet. Never commit `.env.local`, database passwords or Supabase service-role keys.

## Deployment
The GitHub repository is connected to the Vercel project `bizpoint`. Commits to `main` trigger production deployments.

## Next implementation milestones
1. Review and approve the complete database blueprint.
2. Implement Supabase migrations, authentication and tenant-level RLS.
3. Build and test resource APIs.
4. Replace illustrative frontend data with persisted workspace data.
5. Complete interaction, accessibility, security and end-to-end QA.