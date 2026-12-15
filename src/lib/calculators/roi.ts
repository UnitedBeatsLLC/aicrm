/**
 * L5 — Rental ROI calculator.
 *
 * Pure compute: annual cash-on-cash return from purchase price, down payment,
 * renovation costs, monthly rent, and operating expenses.
 */

export interface RoiInput {
  /** Purchase price in dollars. */
  purchasePrice: number;
  /** Down payment in dollars. */
  downPayment: number;
  /** Renovation / upfront costs in dollars. */
  renovationCost: number;
  /** Monthly rental income. */
  monthlyRent: number;
  /** Monthly operating expenses (taxes, insurance, maintenance, vacancy). */
  monthlyExpenses: number;
  /** Monthly mortgage payment (P&I). */
  monthlyMortgage: number;
}

export interface RoiResult {
  /** Total cash invested (down payment + renovation). */
  totalInvested: number;
  /** Annual net cash flow (rent - expenses - mortgage). */
  annualCashFlow: number;
  /** Cash-on-cash return as a percentage. */
  cashOnCashReturn: number;
  /** Annual gross rent. */
  annualRent: number;
}

export function computeRoi(input: RoiInput): RoiResult {
  const {
    purchasePrice,
    downPayment,
    renovationCost,
    monthlyRent,
    monthlyExpenses,
    monthlyMortgage,
  } = input;

  const totalInvested = downPayment + renovationCost;
  const annualRent = monthlyRent * 12;
  const annualCashFlow = annualRent - monthlyExpenses * 12 - monthlyMortgage * 12;

  const cashOnCashReturn = totalInvested > 0 ? (annualCashFlow / totalInvested) * 100 : 0;

  return {
    totalInvested: Math.round(totalInvested),
    annualCashFlow: Math.round(annualCashFlow * 100) / 100,
    cashOnCashReturn: Math.round(cashOnCashReturn * 100) / 100,
    annualRent: Math.round(annualRent),
  };
}
