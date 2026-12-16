export type CVPInput = { fixedCosts:number; sellingPrice:number; variableCost:number; expectedUnits:number; targetProfit:number };
export function calculateCVP(i:CVPInput) {
  const contribution = i.sellingPrice - i.variableCost;
  const ratio = i.sellingPrice > 0 ? contribution / i.sellingPrice : 0;
  const valid = i.fixedCosts >= 0 && i.sellingPrice > 0 && i.variableCost >= 0 && i.expectedUnits >= 0 && contribution > 0;
  const breakEvenUnits = valid ? i.fixedCosts / contribution : null;
  const breakEvenRevenue = valid && ratio > 0 ? i.fixedCosts / ratio : null;
  const totalRevenue = i.sellingPrice * i.expectedUnits;
  const totalVariableCosts = i.variableCost * i.expectedUnits;
  const operatingProfit = totalRevenue - totalVariableCosts - i.fixedCosts;
  const targetUnits = valid ? (i.fixedCosts + Math.max(0,i.targetProfit)) / contribution : null;
  const marginOfSafetyUnits = breakEvenUnits === null ? null : i.expectedUnits - breakEvenUnits;
  return { valid, contribution, contributionMarginRatio:ratio, breakEvenUnits, breakEvenRevenue, totalRevenue, totalVariableCosts, operatingProfit, targetUnits, marginOfSafetyUnits, marginOfSafetyRatio: i.expectedUnits > 0 && marginOfSafetyUnits !== null ? marginOfSafetyUnits/i.expectedUnits : null };
}
