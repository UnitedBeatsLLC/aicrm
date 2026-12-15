/**
 * L5 — Mortgage payment calculator.
 *
 * Pure compute: monthly P&I payment from principal, annual rate, and term.
 * Standard amortization formula. No time math, no DB, no I/O.
 */

export interface MortgageInput {
  /** Loan principal in dollars. */
  principal: number;
  /** Annual interest rate as a percentage (e.g. 6.5 for 6.5%). */
  annualRate: number;
  /** Loan term in years. */
  termYears: number;
}

export interface MortgageResult {
  /** Monthly principal + interest payment. */
  monthlyPayment: number;
  /** Total paid over the life of the loan. */
  totalPaid: number;
  /** Total interest paid. */
  totalInterest: number;
}

export function computeMortgage(input: MortgageInput): MortgageResult {
  const { principal, annualRate, termYears } = input;

  if (principal <= 0 || termYears <= 0) {
    return { monthlyPayment: 0, totalPaid: 0, totalInterest: 0 };
  }

  const monthlyRate = annualRate / 100 / 12;
  const n = termYears * 12;

  let monthlyPayment: number;
  if (monthlyRate === 0) {
    monthlyPayment = principal / n;
  } else {
    monthlyPayment =
      (principal * monthlyRate * Math.pow(1 + monthlyRate, n)) /
      (Math.pow(1 + monthlyRate, n) - 1);
  }

  const totalPaid = monthlyPayment * n;
  return {
    monthlyPayment: Math.round(monthlyPayment * 100) / 100,
    totalPaid: Math.round(totalPaid * 100) / 100,
    totalInterest: Math.round((totalPaid - principal) * 100) / 100,
  };
}
