export type CostBehaviour = 'fixed' | 'variable' | 'mixed' | 'step_fixed' | 'unknown';
export type Traceability = 'direct' | 'indirect' | 'shared' | 'unclassified';
export type FunctionalArea = 'production' | 'selling' | 'administration' | 'distribution' | 'service_delivery' | 'unclassified';

export type CVPProduct = {
  name: string;
  sellingPrice: number;
  variableCost: number;
  expectedUnits: number;
  salesMixWeight?: number;
};

export function assertFiniteNonNegative(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) throw new Error(label + ' must be a finite non-negative number.');
}
function round(value: number, places = 4): number {
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}
function ceilUnits(value: number): number { return Math.ceil(value - 1e-10); }

export function calculateMultiProductCVP(input: {
  fixedCosts: number; targetProfit?: number; products: CVPProduct[];
}) {
  assertFiniteNonNegative(input.fixedCosts, 'Fixed costs');
  assertFiniteNonNegative(input.targetProfit ?? 0, 'Target profit');
  if (!Array.isArray(input.products) || input.products.length === 0) throw new Error('At least one product or service is required.');

  const products = input.products.map((p) => {
    if (typeof p.name !== 'string' || !p.name.trim()) throw new Error('Every scenario item needs a name.');
    if (!Number.isFinite(p.sellingPrice) || p.sellingPrice <= 0) throw new Error(p.name + ': selling price must be greater than zero.');
    assertFiniteNonNegative(p.variableCost, p.name + ' variable cost');
    assertFiniteNonNegative(p.expectedUnits, p.name + ' expected units');
    if (p.variableCost >= p.sellingPrice) throw new Error(p.name + ': variable cost must be below selling price.');
    return { ...p, contributionPerUnit: p.sellingPrice - p.variableCost,
      contributionMarginRatio: (p.sellingPrice - p.variableCost) / p.sellingPrice };
  });

  const weights = products.map(p => p.salesMixWeight ?? p.expectedUnits);
  if (weights.some(w => !Number.isFinite(w) || w < 0) || weights.every(w => w === 0)) {
    throw new Error('Sales mix weights must be non-negative and at least one must be greater than zero.');
  }
  const weightTotal = weights.reduce((a,b)=>a+b,0);
  const mix = products.map((p,i)=>({...p, mixWeight:weights[i]/weightTotal}));
  const weightedContribution = mix.reduce((sum,p)=>sum+p.mixWeight*p.contributionPerUnit,0);
  const weightedPrice = mix.reduce((sum,p)=>sum+p.mixWeight*p.sellingPrice,0);
  const weightedCMR = weightedContribution / weightedPrice;
  const breakEvenCompositeUnits = input.fixedCosts / weightedContribution;
  const targetCompositeUnits = (input.fixedCosts + (input.targetProfit ?? 0)) / weightedContribution;
  const actualRevenue = products.reduce((s,p)=>s+p.sellingPrice*p.expectedUnits,0);
  const actualVariableCosts = products.reduce((s,p)=>s+p.variableCost*p.expectedUnits,0);
  const actualContribution = actualRevenue - actualVariableCosts;
  const actualOperatingProfit = actualContribution - input.fixedCosts;
  const actualTotalUnits = products.reduce((s,p)=>s+p.expectedUnits,0);
  const actualBreakEvenRevenue = input.fixedCosts / weightedCMR;

  return {
    method: 'weighted_average_contribution',
    products: mix.map(p=>({
      name:p.name, sellingPrice:round(p.sellingPrice), variableCost:round(p.variableCost),
      contributionPerUnit:round(p.contributionPerUnit), contributionMarginRatio:round(p.contributionMarginRatio,6),
      expectedUnits:round(p.expectedUnits,4), mixWeight:round(p.mixWeight,6),
      expectedRevenue:round(p.sellingPrice*p.expectedUnits),
      expectedContribution:round(p.contributionPerUnit*p.expectedUnits)
    })),
    weightedAverageContributionPerCompositeUnit:round(weightedContribution),
    weightedAverageSellingPrice:round(weightedPrice),
    weightedContributionMarginRatio:round(weightedCMR,6),
    breakEvenCompositeUnits:round(breakEvenCompositeUnits,6),
    breakEvenCompositeBundlesRoundedUp:ceilUnits(breakEvenCompositeUnits),
    breakEvenRevenue:round(actualBreakEvenRevenue),
    targetCompositeUnits:round(targetCompositeUnits,6),
    targetCompositeBundlesRoundedUp:ceilUnits(targetCompositeUnits),
    targetProfit:round(input.targetProfit ?? 0),
    fixedCosts:round(input.fixedCosts),
    expectedRevenue:round(actualRevenue),
    expectedVariableCosts:round(actualVariableCosts),
    expectedContribution:round(actualContribution),
    expectedOperatingProfit:round(actualOperatingProfit),
    marginOfSafetyRevenue:round(actualRevenue-actualBreakEvenRevenue),
    marginOfSafetyRatio:actualRevenue>0?round((actualRevenue-actualBreakEvenRevenue)/actualRevenue,6):null,
    expectedTotalUnits:round(actualTotalUnits,4),
    assumptions: [
      'Break-even and target-profit volumes use the supplied sales-mix weights.',
      'Sales mix is assumed constant at the break-even and target-profit levels.',
      'Costs and selling prices are assumed linear within the relevant activity range.',
      'Fixed costs relate to the same reporting period as expected sales.'
    ]
  };
}

export type InventoryMovement = {
  id: string; date: string; type: 'receipt'|'issue'|'return_in'|'adjustment_in'|'adjustment_out';
  quantity: number; unitCost?: number;
};
export function valueInventory(movements: InventoryMovement[], method: 'fifo'|'moving_weighted_average') {
  if (!Array.isArray(movements)) throw new Error('Inventory movements must be provided as a list.');
  if (method !== 'fifo' && method !== 'moving_weighted_average') throw new Error('Unsupported inventory valuation method.');
  const ids = new Set<string>();
  for (const movement of movements) {
    if (!movement || typeof movement.id !== 'string' || !movement.id.trim()) throw new Error('Every inventory movement needs an ID.');
    if (ids.has(movement.id)) throw new Error('Inventory movement IDs must be unique.');
    ids.add(movement.id);
    if (typeof movement.date !== 'string' || !/^\\d{4}-\\d{2}-\\d{2}$/.test(movement.date) || Number.isNaN(Date.parse(movement.date)) || new Date(movement.date + 'T00:00:00Z').toISOString().slice(0,10) !== movement.date) {
      throw new Error('Every inventory movement needs a valid YYYY-MM-DD date.');
    }
    if (!['receipt','issue','return_in','adjustment_in','adjustment_out'].includes(movement.type)) throw new Error('Unsupported inventory movement type.');
  }
  const ordered = [...movements].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
  let quantity = 0, value = 0, cogs = 0;
  const layers: { quantity:number; unitCost:number; sourceId:string }[] = [];
  const ledger: {id:string;date:string;type:string;quantity:number;unitCost:number;inventoryValue:number;cogs:number;onHand:number}[] = [];
  for (const m of ordered) {
    assertFiniteNonNegative(m.quantity,'Movement quantity');
    if (m.quantity === 0) throw new Error('Inventory movement quantity must be greater than zero.');
    const inbound = ['receipt','return_in','adjustment_in'].includes(m.type);
    let unitCost = m.unitCost ?? (quantity > 0 ? value/quantity : 0);
    let movementValue = 0, movementCogs = 0;
    if (inbound) {
      if (m.unitCost === undefined || !Number.isFinite(m.unitCost) || m.unitCost < 0) throw new Error('An inbound inventory movement requires a valid unit cost.');
      movementValue = m.quantity*m.unitCost; quantity += m.quantity; value += movementValue;
      if (method==='fifo') layers.push({quantity:m.quantity,unitCost:m.unitCost,sourceId:m.id});
    } else {
      if (m.quantity > quantity + 1e-8) throw new Error('Insufficient inventory for movement ' + m.id + '. Negative inventory is not allowed.');
      if (method==='fifo') {
        let remaining=m.quantity; movementCogs=0;
        while (remaining>1e-8) {
          const layer=layers.find(x=>x.quantity>1e-8);
          if (!layer) throw new Error('FIFO cost layers do not reconcile with on-hand quantity.');
          const taken=Math.min(remaining,layer.quantity);
          movementCogs+=taken*layer.unitCost; layer.quantity-=taken; remaining-=taken;
        }
        unitCost=movementCogs/m.quantity;
      } else {
        unitCost=quantity===0?0:value/quantity;
        movementCogs=m.quantity*unitCost;
      }
      quantity-=m.quantity; value-=movementCogs; cogs+=movementCogs;
      if (Math.abs(quantity)<1e-8) {quantity=0;value=0;}
    }
    ledger.push({id:m.id,date:m.date,type:m.type,quantity:m.quantity,unitCost:round(unitCost,6),
      inventoryValue:round(value),cogs:round(movementCogs),onHand:round(quantity,6)});
  }
  return {method,closingQuantity:round(quantity,6),closingInventoryValue:round(value),
    averageUnitCost:quantity>0?round(value/quantity,6):0,totalCOGS:round(cogs),ledger};
}

export function calculateManufacturingUnitCost(input: {
  outputQuantity:number; materials:number; directLabour:number; variableOverhead:number; fixedOverhead:number;
}) {
  assertFiniteNonNegative(input.outputQuantity,'Output quantity');
  if (input.outputQuantity<=0) throw new Error('Output quantity must be greater than zero.');
  for (const k of ['materials','directLabour','variableOverhead','fixedOverhead'] as const) assertFiniteNonNegative(input[k],k);
  const totalManufacturingCost=input.materials+input.directLabour+input.variableOverhead+input.fixedOverhead;
  return {materials:round(input.materials),directLabour:round(input.directLabour),
    variableOverhead:round(input.variableOverhead),fixedOverhead:round(input.fixedOverhead),
    totalManufacturingCost:round(totalManufacturingCost),outputQuantity:input.outputQuantity,
    unitManufacturingCost:round(totalManufacturingCost/input.outputQuantity,6),
    primeCost:round(input.materials+input.directLabour),
    conversionCost:round(input.directLabour+input.variableOverhead+input.fixedOverhead)};
}

export function calculateServiceProjectProfitability(input: {
  revenue:number; labourHours:number; hourlyLabourCost:number; subcontractors:number; otherDirectCosts:number; allocatedOverheads:number;
}) {
  for (const k of ['revenue','labourHours','hourlyLabourCost','subcontractors','otherDirectCosts','allocatedOverheads'] as const) assertFiniteNonNegative(input[k],k);
  const labourCost=input.labourHours*input.hourlyLabourCost;
  const directCost=labourCost+input.subcontractors+input.otherDirectCosts;
  const totalCost=directCost+input.allocatedOverheads;
  const grossProfit=input.revenue-directCost;
  const operatingProfit=input.revenue-totalCost;
  return {revenue:round(input.revenue),labourCost:round(labourCost),directCost:round(directCost),
    allocatedOverheads:round(input.allocatedOverheads),totalCost:round(totalCost),
    grossProfit:round(grossProfit),grossMargin:input.revenue>0?round(grossProfit/input.revenue,6):null,
    operatingProfit:round(operatingProfit),operatingMargin:input.revenue>0?round(operatingProfit/input.revenue,6):null};
}

export function suggestCostClassification(input: {
  description:string; transactionType:'income'|'expense'; amount:number;
  quantity?:number; previousObservations?:{activity:number;cost:number}[];
}) {
  if (!input || typeof input.description !== 'string') throw new Error('A cost description is required.');
  assertFiniteNonNegative(input.amount,'Amount');
  if (input.transactionType==='income') return {
    behaviour:'not_applicable',traceability:'unclassified',functionalArea:'unclassified',treatment:'not_applicable',
    confidence:0.99,rationale:'Income is not classified as a cost. Revenue should be analyzed separately.'
  };
  if (input.transactionType !== 'expense') throw new Error('Transaction type must be income or expense.');
  const d=input.description.toLowerCase();
  const variableTerms=['raw material','materials','packaging per unit','sales commission','shipping per order','merchant fee','hourly contractor'];
  const fixedTerms=['rent','insurance','salary','salaries','subscription','license','depreciation'];
  const mixedTerms=['electricity','utility','utilities','internet','telephone','maintenance'];
  const variable=variableTerms.some(x=>d.includes(x)), fixed=fixedTerms.some(x=>d.includes(x)), mixed=mixedTerms.some(x=>d.includes(x));
  let behaviour:CostBehaviour='unknown', confidence=0.2, rationale='Description alone is insufficient to determine cost behaviour. Confirm the underlying cost driver and contract.';
  if (variable && !fixed && !mixed) {behaviour='variable';confidence=0.4;rationale='Description is a possible variable-cost clue only. Confirm that the cost changes with units, orders or activity.';}
  if (fixed && !variable && !mixed) {behaviour='fixed';confidence=0.4;rationale='Description is a possible fixed-cost clue only. Confirm the time commitment, capacity and any variable component.';}
  if (mixed || (variable&&fixed)) {behaviour='mixed';confidence=0.35;rationale='This may contain fixed and variable components. Split it using invoices, usage or contract details before classifying.';}
  const observations=input.previousObservations||[];
  if (observations.length>=3) {
    const xs=observations.map(o=>o.activity), ys=observations.map(o=>o.cost);
    if (xs.every(Number.isFinite)&&ys.every(Number.isFinite)&&Math.max(...xs)>Math.min(...xs)) {
      const xbar=xs.reduce((a,b)=>a+b,0)/xs.length, ybar=ys.reduce((a,b)=>a+b,0)/ys.length;
      const denominator=xs.reduce((s,x)=>s+(x-xbar)**2,0);
      if (denominator>0) {
        const slope=xs.reduce((s,x,i)=>s+(x-xbar)*(ys[i]-ybar),0)/denominator;
        const intercept=ybar-slope*xbar;
        const predicted=xs.map(x=>intercept+slope*x);
        const ssTot=ys.reduce((s,y)=>s+(y-ybar)**2,0), ssRes=ys.reduce((s,y,i)=>s+(y-predicted[i])**2,0);
        const r2=ssTot===0?0:Math.max(0,1-ssRes/ssTot);
        if (slope>0 && r2>=0.7) {behaviour='variable';confidence=Math.min(0.75,0.45+r2*0.3);rationale='Historical observations show a positive relationship with the supplied activity measure (R² '+r2.toFixed(2)+'). Validate consistent periods, prices and the activity driver.';}
        else if (Math.abs(slope)<1e-8 && r2>=0.7) {behaviour='fixed';confidence=Math.min(0.7,0.4+r2*0.3);rationale='Historical costs were relatively stable across the supplied activity range. Check capacity thresholds and step-fixed behaviour.';}
        else if (r2<0.7) {behaviour='mixed';confidence=0.35;rationale='Observed costs do not fit a stable linear relationship. Investigate mixed costs, one-off items, seasonality and changing rates.';}
      }
    } else {
      rationale += ' Historical observations were ignored because activity values must vary and all observations must be numeric.';
    }
  }
  const functionalArea:FunctionalArea =
    /factory|production|machine|raw material|manufactur/.test(d)?'production':
    /advert|marketing|commission|sales/.test(d)?'selling':
    /delivery|freight|courier|shipping/.test(d)?'distribution':
    /client|project|consult|service/.test(d)?'service_delivery':'unclassified';
  // A text heuristic cannot establish whether a cost is traceable to a specific cost object.
  const traceability:Traceability='unclassified';
  // Do not infer product-vs-period treatment until the functional area is confirmed.
  const treatment=functionalArea==='production'?'product_cost':
    functionalArea==='unclassified'?'not_applicable':'period_cost';
  return {behaviour,traceability,functionalArea,treatment,confidence,rationale,
    reviewRequired:true,source:'heuristic_suggestion'};
}
