import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  calculateMultiProductCVP,
  valueInventory,
  calculateManufacturingUnitCost,
  calculateServiceProjectProfitability,
  suggestCostClassification,
  type CVPProduct,
  type InventoryMovement,
} from '@/lib/accounting/engine';

export const runtime = 'nodejs';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const body: unknown = await request.json();
    if (!isRecord(body) || typeof body.action !== 'string' || !isRecord(body.input)) {
      return NextResponse.json(
        { error: 'A supported calculation action and input object are required.' },
        { status: 400 },
      );
    }

    const input = body.input;
    let result: unknown;
    switch (body.action) {
      case 'cvp': {
        if (typeof input.fixedCosts !== 'number' || !Array.isArray(input.products)) {
          return NextResponse.json({ error: 'CVP requires fixedCosts and a products list.' }, { status: 400 });
        }
        result = calculateMultiProductCVP({
          fixedCosts: input.fixedCosts,
          targetProfit: typeof input.targetProfit === 'number' ? input.targetProfit : undefined,
          products: input.products as CVPProduct[],
        });
        break;
      }
      case 'inventory': {
        if (input.method !== 'fifo' && input.method !== 'moving_weighted_average') {
          return NextResponse.json({ error: 'Choose fifo or moving_weighted_average.' }, { status: 400 });
        }
        if (!Array.isArray(input.movements)) {
          return NextResponse.json({ error: 'Inventory movements must be provided as a list.' }, { status: 400 });
        }
        result = valueInventory(input.movements as InventoryMovement[], input.method);
        break;
      }
      case 'manufacturing':
        result = calculateManufacturingUnitCost(input as Parameters<typeof calculateManufacturingUnitCost>[0]);
        break;
      case 'service_project':
        result = calculateServiceProjectProfitability(input as Parameters<typeof calculateServiceProjectProfitability>[0]);
        break;
      case 'classify_cost':
        result = suggestCostClassification(input as Parameters<typeof suggestCostClassification>[0]);
        break;
      default:
        return NextResponse.json({ error: 'Unsupported calculation action.' }, { status: 400 });
    }

    // Resolve the authenticated user's default workspace and primary business.
    const { data: workspaces, error: workspaceError } = await supabase.rpc('get_my_workspaces');
    if (workspaceError) {
      return NextResponse.json({ error: 'Could not resolve your workspace. Refresh and sign in again.' }, { status: 403 });
    }
    const workspace = Array.isArray(workspaces) ? workspaces[0] : null;
    if (!workspace?.workspace_id) {
      return NextResponse.json({ error: 'Create or join a workspace before saving calculations.' }, { status: 409 });
    }

    const { data: profile, error: profileError } = await supabase
      .from('business_profiles')
      .select('id,base_currency')
      .eq('workspace_id', workspace.workspace_id)
      .eq('is_primary', true)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json({ error: 'Set up your primary business profile before saving calculations.' }, { status: 409 });
    }

    // Store a reproducible analysis snapshot; this does not create or post a journal entry.
    const { data: savedRun, error: saveError } = await supabase
      .from('calculation_runs')
      .insert({
        workspace_id: workspace.workspace_id,
        business_profile_id: profile.id,
        calculation_type: body.action,
        calculation_version: 'bizpoint-accounting-1.0',
        currency: profile.base_currency,
        inputs_snapshot: input,
        policy_snapshot: {
          currency: profile.base_currency,
          source: 'accounting_workbench',
          assumptions: isRecord(result) && Array.isArray(result.assumptions) ? result.assumptions : [],
        },
        outputs: result,
        run_by: user.id,
      })
      .select('id,run_at')
      .single();

    if (saveError) {
      const missingSchema = saveError.code === '42P01' || saveError.code === 'PGRST205';
      return NextResponse.json({
        error: missingSchema
          ? 'Accounting history is not installed in the connected database yet. Apply the reviewed BizPoint accounting migrations in a test project first.'
          : 'The calculation completed, but its history could not be saved. Check your workspace permissions and accounting database setup.',
      }, { status: missingSchema ? 503 : 422 });
    }

    return NextResponse.json({
      success: true,
      action: body.action,
      result,
      savedRunId: savedRun.id,
      savedAt: savedRun.run_at,
      postedToLedger: false,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Calculation failed.';
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
