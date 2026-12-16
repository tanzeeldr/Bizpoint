# BizPoint — business decision workspace

BizPoint is a Next.js frontend prototype for business and financial planning workflows. The current release is a workspace UI foundation with empty states; it is not yet a production system.

## Current capabilities
- Responsive workspace shell and module navigation.
- Empty-state screens for overview, business profile, products and services, CVP, break-even, budgeting, reports and settings.
- Business profile form interactions held in temporary browser state only.
- Frontend-to-backend readiness mapping in `docs/frontend-backend-readiness.md`.

## Important current limitations
- Supabase is not connected; no user authentication or database persistence exists.
- The workspace UI is currently a frontend preview and is not protected by production authentication. Do not use it for confidential business information.
- No demo workspace or invented financial figures are displayed.
- Business profile inputs are temporary and are not saved after refresh.
- Most create, analysis, reporting, search and notification workflows are empty-state entry points pending implementation.
- The CVP API, if used directly, is stateless and does not save scenarios.
- Currency selection is a workspace preference concept only; no foreign-exchange conversion is performed.
- The planned CVP model still needs decisions on multi-product sales mix, tax, financing, inventory changes and production-versus-sales differences.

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
The GitHub repository is connected to the Vercel project `bizpoint`. Commits to `main` trigger deployments.

## Next implementation milestones
1. Review and approve the complete database blueprint.
2. Implement Supabase migrations, authentication and tenant-level RLS.
3. Build and test resource APIs.
4. Connect frontend forms and empty states to persisted workspace data.
5. Complete interaction, accessibility, security and end-to-end QA.