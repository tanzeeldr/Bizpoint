import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  calculateMultiProductCVP, valueInventory, calculateManufacturingUnitCost,
  calculateServiceProjectProfitability, suggestCostClassification
} from '@/lib/accounting/engine';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });

    const body = await request.json();
    if (!body || typeof body !== 'object' || typeof body.action !== 'string') {
      return NextResponse.json({ error: 'A calculation action is required.' }, { status: 400 });
    }

    let result: unknown;
    switch (body.action) {
      case 'cvp':
        result = calculateMultiProductCVP(body.input);
        break;
      case 'inventory':
        if (!['fifo','moving_weighted_average'].includes(body.input?.method)) {
          return NextResponse.json({ error: 'Choose fifo or moving_weighted_average.' }, { status: 400 });
        }
        result = valueInventory(body.input.movements, body.input.method);
        break;
      case 'manufacturing':
        result = calculateManufacturingUnitCost(body.input);
        break;
      case 'service_project':
        result = calculateServiceProjectProfitability(body.input);
        break;
      case 'classify_cost':
        result = suggestCostClassification(body.input);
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
