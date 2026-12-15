/**
 * L5 — Affordability calculator.
 *
 * Pure compute: max home price from gross monthly income, monthly debts,
 * down payment, and rate/term. Uses the standard 28/36 rule (front-end DTI 28%,
 * back-end DTI 36%). The binding constraint is whichever is tighter.
 */

export interface AffordabilityInput {
  /** Gross monthly income in dollars. */
  monthlyIncome: number;
  /** Total monthly debt payments (car, student loans, credit cards, etc.). */
  monthlyDebts: number;
  /** Down payment in dollars. */
  downPayment: number;
  /** Annual interest rate as a percentage. */
  annualRate: number;
  /** Loan term in years. */
  termYears: number;
  /** Front-end DTI cap (default 0.28 = 28%). */
  frontEndDti?: number;
  /** Back-end DTI cap (default 0.36 = 36%). */
  backEndDti?: number;
  /** Estimated annual property tax + insurance as % of home value (default 1.5%). */
  taxInsurancePct?: number;
}

export interface AffordabilityResult {
  /** Maximum affordable home price. */
  maxHomePrice: number;
  /** Monthly housing payment at that price (P&I + tax/insurance). */
  monthlyHousing: number;
  /** Which constraint bound the result. */
  boundBy: 'front-end' | 'back-end';
}

export function computeAffordability(input: AffordabilityInput): AffordabilityResult {
  const {
    monthlyIncome,
    monthlyDebts,
    downPayment,
    annualRate,
    termYears,
    frontEndDti = 0.28,
    backEndDti = 0.36,
    taxInsurancePct = 0.015,
  } = input;

  if (monthlyIncome <= 0 || termYears <= 0) {
    return { maxHomePrice: 0, monthlyHousing: 0, boundBy: 'front-end' };
  }

  const monthlyRate = annualRate / 100 / 12;
  const n = termYears * 12;

  // Max monthly housing payment under each constraint.
  const maxHousingFront = monthlyIncome * frontEndDti;
  const maxHousingBack = monthlyIncome * backEndDti - monthlyDebts;

  // Use the tighter constraint.
  const boundBy = maxHousingBack < maxHousingFront ? 'back-end' : 'front-end';
  const maxHousing = Math.min(maxHousingFront, maxHousingBack);

  if (maxHousing <= 0) {
    return { maxHomePrice: 0, monthlyHousing: 0, boundBy };
  }

  // Split maxHousing into P&I + tax/insurance. Tax/insurance is a % of home price,
  // and home price = loan + downPayment. Solve:
  //   maxHousing = P&I(loan) + taxInsurancePct * (loan + downPayment) / 12
  // Approximate: tax/insurance monthly = taxInsurancePct * homePrice / 12
  // Iterate once (tax/insurance is small relative to P&I):
  const monthlyTaxInsRate = taxInsurancePct / 12;

  // P&I capacity = maxHousing - taxInsurance on estimated home price.
  // Estimate home price ignoring tax/insurance first, then refine.
  let piCapacity = maxHousing;

  for (let iter = 0; iter < 3; iter++) {
    const loan = loanFromPayment(piCapacity, monthlyRate, n);
    const homePrice = loan + downPayment;
    const taxIns = homePrice * monthlyTaxInsRate;
    piCapacity = maxHousing - taxIns;
    if (piCapacity <= 0) {
      return { maxHomePrice: 0, monthlyHousing: 0, boundBy };
    }
  }

  const loan = loanFromPayment(piCapacity, monthlyRate, n);
  const homePrice = loan + downPayment;

  return {
    maxHomePrice: Math.round(homePrice),
    monthlyHousing: Math.round(maxHousing * 100) / 100,
    boundBy,
  };
}

/** Invert the amortization formula: loan principal from a monthly payment. */
function loanFromPayment(payment: number, monthlyRate: number, n: number): number {
  if (payment <= 0) return 0;
  if (monthlyRate === 0) return payment * n;
  return (
    (payment * (Math.pow(1 + monthlyRate, n) - 1)) /
    (monthlyRate * Math.pow(1 + monthlyRate, n))
  );
}
