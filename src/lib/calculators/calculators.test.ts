import { describe, it, expect } from 'vitest';
import { computeMortgage } from './mortgage';
import { computeAffordability } from './affordability';
import { computeRoi } from './roi';

describe('computeMortgage', () => {
  it('computes standard 30-year fixed payment', () => {
    // $300k at 6.5% for 30 years ≈ $1,896.20/mo
    const r = computeMortgage({ principal: 300_000, annualRate: 6.5, termYears: 30 });
    expect(r.monthlyPayment).toBeCloseTo(1896.20, 1);
    expect(r.totalPaid).toBeCloseTo(1896.20 * 360, -1);
    expect(r.totalInterest).toBeCloseTo(r.totalPaid - 300_000, -1);
  });

  it('handles 0% interest', () => {
    const r = computeMortgage({ principal: 120_000, annualRate: 0, termYears: 10 });
    expect(r.monthlyPayment).toBe(1000);
    expect(r.totalInterest).toBe(0);
  });

  it('returns zeros for non-positive principal', () => {
    const r = computeMortgage({ principal: 0, annualRate: 5, termYears: 30 });
    expect(r.monthlyPayment).toBe(0);
  });

  it('returns zeros for non-positive term', () => {
    const r = computeMortgage({ principal: 100_000, annualRate: 5, termYears: 0 });
    expect(r.monthlyPayment).toBe(0);
  });

  it('shorter term = higher payment, less interest', () => {
    const long = computeMortgage({ principal: 200_000, annualRate: 6, termYears: 30 });
    const short = computeMortgage({ principal: 200_000, annualRate: 6, termYears: 15 });
    expect(short.monthlyPayment).toBeGreaterThan(long.monthlyPayment);
    expect(short.totalInterest).toBeLessThan(long.totalInterest);
  });
});

describe('computeAffordability', () => {
  it('respects front-end DTI when debts are low', () => {
    const r = computeAffordability({
      monthlyIncome: 10_000,
      monthlyDebts: 0,
      downPayment: 50_000,
      annualRate: 6.5,
      termYears: 30,
    });
    expect(r.boundBy).toBe('front-end');
    expect(r.maxHomePrice).toBeGreaterThan(0);
  });

  it('respects back-end DTI when debts are high', () => {
    const r = computeAffordability({
      monthlyIncome: 10_000,
      monthlyDebts: 2_500,
      downPayment: 50_000,
      annualRate: 6.5,
      termYears: 30,
    });
    expect(r.boundBy).toBe('back-end');
    expect(r.maxHomePrice).toBeGreaterThan(0);
  });

  it('returns zero for zero income', () => {
    const r = computeAffordability({
      monthlyIncome: 0,
      monthlyDebts: 0,
      downPayment: 0,
      annualRate: 6,
      termYears: 30,
    });
    expect(r.maxHomePrice).toBe(0);
  });

  it('higher income = higher max price', () => {
    const low = computeAffordability({ monthlyIncome: 5_000, monthlyDebts: 0, downPayment: 20_000, annualRate: 6, termYears: 30 });
    const high = computeAffordability({ monthlyIncome: 15_000, monthlyDebts: 0, downPayment: 20_000, annualRate: 6, termYears: 30 });
    expect(high.maxHomePrice).toBeGreaterThan(low.maxHomePrice);
  });
});

describe('computeRoi', () => {
  it('computes cash-on-cash return', () => {
    const r = computeRoi({
      purchasePrice: 200_000,
      downPayment: 40_000,
      renovationCost: 10_000,
      monthlyRent: 2_000,
      monthlyExpenses: 500,
      monthlyMortgage: 1_000,
    });
    expect(r.totalInvested).toBe(50_000);
    expect(r.annualCashFlow).toBe((2_000 - 500 - 1_000) * 12); // 6_000
    expect(r.cashOnCashReturn).toBeCloseTo(12.0, 1);
    expect(r.annualRent).toBe(24_000);
  });

  it('handles negative cash flow', () => {
    const r = computeRoi({
      purchasePrice: 300_000,
      downPayment: 60_000,
      renovationCost: 0,
      monthlyRent: 1_000,
      monthlyExpenses: 800,
      monthlyMortgage: 1_500,
    });
    expect(r.annualCashFlow).toBeLessThan(0);
    expect(r.cashOnCashReturn).toBeLessThan(0);
  });

  it('returns zero ROI when totalInvested is zero', () => {
    const r = computeRoi({
      purchasePrice: 100_000,
      downPayment: 0,
      renovationCost: 0,
      monthlyRent: 1_000,
      monthlyExpenses: 0,
      monthlyMortgage: 0,
    });
    expect(r.cashOnCashReturn).toBe(0);
  });
});
