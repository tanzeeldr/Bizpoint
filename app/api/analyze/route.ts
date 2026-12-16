import { NextResponse } from 'next/server';
import { calculateCVP } from '@/lib/cvp';
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const values = ['fixedCosts','sellingPrice','variableCost','expectedUnits','targetProfit'];
    for (const key of values) if (typeof body[key] !== 'number' || !Number.isFinite(body[key])) return NextResponse.json({error:`${key} must be a valid number`},{status:400});
    const result = calculateCVP(body);
    if (!result.valid) return NextResponse.json({error:'Selling price must be greater than variable cost; costs and units must be non-negative.'},{status:422});
    return NextResponse.json(result);
  } catch { return NextResponse.json({error:'Invalid request body'},{status:400}); }
}
