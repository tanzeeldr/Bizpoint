import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMultiProductCVP,
  valueInventory,
  calculateManufacturingUnitCost,
  calculateServiceProjectProfitability,
  suggestCostClassification,
} from '../lib/accounting/engine';

test('multi-product CVP calculates weighted contribution and break-even revenue', () => {
  const result = calculateMultiProductCVP({
    fixedCosts: 5000,
    targetProfit: 3000,
    products: [
      { name: 'A', sellingPrice: 100, variableCost: 60, expectedUnits: 100, salesMixWeight: 70 },
      { name: 'B', sellingPrice: 150, variableCost: 90, expectedUnits: 50, salesMixWeight: 30 },
    ],
  });
  assert.equal(result.weightedAverageContributionPerCompositeUnit, 46);
  assert.equal(result.breakEvenCompositeBundlesRoundedUp, 109);
  assert.equal(result.breakEvenRevenue, 12500);
  assert.equal(result.expectedOperatingProfit, 2500);
});

test('CVP rejects zero contribution and empty sales mix', () => {
  assert.throws(() => calculateMultiProductCVP({ fixedCosts: 1, products: [] }), /At least one/);
  assert.throws(() => calculateMultiProductCVP({
    fixedCosts: 1, products: [{ name: 'A', sellingPrice: 10, variableCost: 10, expectedUnits: 1 }],
  }), /below selling price/);
});

test('FIFO inventory valuation consumes oldest cost layers first', () => {
  const result = valueInventory([
    { id: 'r1', date: '2026-01-01', type: 'receipt', quantity: 100, unitCost: 10 },
    { id: 'i1', date: '2026-01-02', type: 'issue', quantity: 40 },
    { id: 'r2', date: '2026-01-03', type: 'receipt', quantity: 60, unitCost: 12 },
    { id: 'i2', date: '2026-01-04', type: 'issue', quantity: 50 },
  ], 'fifo');
  assert.equal(result.totalCOGS, 900);
  assert.equal(result.closingQuantity, 70);
  assert.equal(result.closingInventoryValue, 820);
});

test('moving weighted average recalculates after receipts', () => {
  const result = valueInventory([
    { id: 'r1', date: '2026-01-01', type: 'receipt', quantity: 100, unitCost: 10 },
    { id: 'i1', date: '2026-01-02', type: 'issue', quantity: 40 },
    { id: 'r2', date: '2026-01-03', type: 'receipt', quantity: 60, unitCost: 12 },
    { id: 'i2', date: '2026-01-04', type: 'issue', quantity: 50 },
  ], 'moving_weighted_average');
  assert.equal(result.totalCOGS, 950);
  assert.equal(result.closingQuantity, 70);
  assert.equal(result.closingInventoryValue, 770);
});

test('inventory rejects negative stock, duplicate IDs and invalid dates', () => {
  assert.throws(() => valueInventory([
    { id: 'i1', date: '2026-01-01', type: 'issue', quantity: 1 },
  ], 'fifo'), /Insufficient inventory/);
  assert.throws(() => valueInventory([
    { id: 'x', date: '2026-01-01', type: 'receipt', quantity: 1, unitCost: 1 },
    { id: 'x', date: '2026-01-02', type: 'issue', quantity: 1 },
  ], 'fifo'), /IDs must be unique/);
  assert.throws(() => valueInventory([
    { id: 'x', date: '2026-02-31', type: 'receipt', quantity: 1, unitCost: 1 },
  ], 'fifo'), /valid YYYY-MM-DD/);
});

test('manufacturing cost separates prime and conversion cost', () => {
  const result = calculateManufacturingUnitCost({
    outputQuantity: 100, materials: 12000, directLabour: 5000,
    variableOverhead: 1800, fixedOverhead: 2200,
  });
  assert.equal(result.unitManufacturingCost, 210);
  assert.equal(result.primeCost, 17000);
  assert.equal(result.conversionCost, 9000);
});

test('service project profitability separates direct and allocated costs', () => {
  const result = calculateServiceProjectProfitability({
    revenue: 25000, labourHours: 80, hourlyLabourCost: 100,
    subcontractors: 1500, otherDirectCosts: 500, allocatedOverheads: 2000,
  });
  assert.equal(result.directCost, 10000);
  assert.equal(result.grossProfit, 15000);
  assert.equal(result.operatingProfit, 13000);
});

test('cost classification keeps traceability unclassified without cost-object evidence', () => {
  const result = suggestCostClassification({ description: 'Electricity bill', transactionType: 'expense', amount: 12000 });
  assert.equal(result.behaviour, 'mixed');
  assert.equal(result.traceability, 'unclassified');
  assert.equal(result.functionalArea, 'unclassified');
  assert.equal(result.treatment, 'not_applicable');
  assert.equal(result.reviewRequired, true);
});
