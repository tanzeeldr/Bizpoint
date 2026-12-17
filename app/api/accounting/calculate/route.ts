import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  calculateMultiProductCVP, valueInventory, calculateManufacturingUnitCost,
  calculateServiceProjectProfitability, suggestCostClassification,
  type CVPProduct, type InventoryMovement
} from '@/lib/accounting/engine';

export const runtime = 'nodejs';

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  try {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });

    const body: unknown = await request.json();
    if (!isRecord(body) || typeof body.action !== 'string' || !isRecord(body.input)) {
      return NextResponse.json({ error: 'A supported calculation action and input object are required.' }, { status: 400 });
    }

    let result: unknown;
    switch (body.action) {
      case 'cvp':
        result = calculateMultiProductCVP({\n          fixedCosts: Number(body.input.fixedCosts),\n          targetProfit: body.input.targetProfit === undefined ? undefined : Number(body.input.targetProfit),\n          products: body.input.products as CVPProduct[],\n        });
        break;
      case 'inventory':
        if (!['fifo','moving_weighted_average'].includes(body.input.method)) {
          return NextResponse.json({ error: 'Choose fifo or moving_weighted_average.' }, { status: 400 });
        }
        if (!Array.isArray(body.input.movements)) {
          return NextResponse.json({ error: 'Inventory movements must be provided as a list.' }, { status: 400 });
        }
        result = valueInventory(body.input.movements as InventoryMovement[], body.input.method as 'fifo' | 'moving_weighted_average');
        break;
      case 'manufacturing':
        result = calculateManufacturingUnitCost(body.input as Parameters<typeof calculateManufacturingUnitCost>[0]);
        break;
      case 'service_project':
        result = calculateServiceProjectProfitability(body.input as Parameters<typeof calculateServiceProjectProfitability>[0]);
        break;
      case 'classify_cost':
        result = suggestCostClassification(body.input as Parameters<typeof suggestCostClassification>[0]);
        break;
      default:
        return NextResponse.json({ error: 'Unsupported calculation action.' }, { status: 400 });
    }
    return NextResponse.json({ success: true, action: body.action, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Calculation failed.';
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
