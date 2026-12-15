'use client';
// L5 — Calculator cards (mortgage, affordability, ROI).
// Pure client-side interactive inputs; no API calls.

import React, { useState, useMemo } from 'react';
import { computeMortgage } from '@/lib/calculators/mortgage';
import { computeAffordability } from '@/lib/calculators/affordability';
import { computeRoi } from '@/lib/calculators/roi';

function fmt(n: number): string {
  return n.toLocaleString('en-US', { maximumFractionDigits: 0 });
}

function InputRow({ label, value, onChange, prefix, suffix }: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  prefix?: string;
  suffix?: string;
}) {
  return (
    <label className="flex items-center justify-between gap-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="flex items-center gap-1">
        {prefix && <span className="text-muted-foreground text-xs">{prefix}</span>}
        <input
          type="number"
          value={value || ''}
          onChange={(e) => onChange(Number(e.target.value) || 0)}
          className="w-24 rounded-md border px-2 py-1 text-right text-sm"
        />
        {suffix && <span className="text-muted-foreground text-xs">{suffix}</span>}
      </span>
    </label>
  );
}

function MortgageCard() {
  const [principal, setPrincipal] = useState(300_000);
  const [rate, setRate] = useState(6.5);
  const [term, setTerm] = useState(30);
  const result = useMemo(() => computeMortgage({ principal, annualRate: rate, termYears: term }), [principal, rate, term]);

  return (
    <div className="rounded-lg border p-4 space-y-3">
      <h3 className="font-semibold text-sm">Mortgage Payment</h3>
      <InputRow label="Loan amount" value={principal} onChange={setPrincipal} prefix="$" />
      <InputRow label="Interest rate" value={rate} onChange={setRate} suffix="%" />
      <InputRow label="Term" value={term} onChange={setTerm} suffix="yrs" />
      <div className="pt-2 border-t space-y-1">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Monthly P&I</span>
          <span className="font-semibold">${fmt(result.monthlyPayment)}</span>
        </div>
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Total interest</span>
          <span>${fmt(result.totalInterest)}</span>
        </div>
      </div>
    </div>
  );
}

function AffordabilityCard() {
  const [income, setIncome] = useState(10_000);
  const [debts, setDebts] = useState(500);
  const [down, setDown] = useState(50_000);
  const [rate, setRate] = useState(6.5);
  const [term, setTerm] = useState(30);
  const result = useMemo(
    () => computeAffordability({ monthlyIncome: income, monthlyDebts: debts, downPayment: down, annualRate: rate, termYears: term }),
    [income, debts, down, rate, term]
  );

  return (
    <div className="rounded-lg border p-4 space-y-3">
      <h3 className="font-semibold text-sm">Affordability</h3>
      <InputRow label="Monthly income" value={income} onChange={setIncome} prefix="$" />
      <InputRow label="Monthly debts" value={debts} onChange={setDebts} prefix="$" />
      <InputRow label="Down payment" value={down} onChange={setDown} prefix="$" />
      <InputRow label="Rate" value={rate} onChange={setRate} suffix="%" />
      <InputRow label="Term" value={term} onChange={setTerm} suffix="yrs" />
      <div className="pt-2 border-t space-y-1">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Max home price</span>
          <span className="font-semibold">${fmt(result.maxHomePrice)}</span>
        </div>
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Monthly housing</span>
          <span>${fmt(result.monthlyHousing)} ({result.boundBy})</span>
        </div>
      </div>
    </div>
  );
}

function RoiCard() {
  const [price, setPrice] = useState(200_000);
  const [down, setDown] = useState(40_000);
  const [reno, setReno] = useState(10_000);
  const [rent, setRent] = useState(2_000);
  const [expenses, setExpenses] = useState(500);
  const [mortgage, setMortgage] = useState(1_000);
  const result = useMemo(
    () => computeRoi({ purchasePrice: price, downPayment: down, renovationCost: reno, monthlyRent: rent, monthlyExpenses: expenses, monthlyMortgage: mortgage }),
    [price, down, reno, rent, expenses, mortgage]
  );

  return (
    <div className="rounded-lg border p-4 space-y-3">
      <h3 className="font-semibold text-sm">Rental ROI</h3>
      <InputRow label="Purchase price" value={price} onChange={setPrice} prefix="$" />
      <InputRow label="Down payment" value={down} onChange={setDown} prefix="$" />
      <InputRow label="Renovation" value={reno} onChange={setReno} prefix="$" />
      <InputRow label="Monthly rent" value={rent} onChange={setRent} prefix="$" />
      <InputRow label="Monthly expenses" value={expenses} onChange={setExpenses} prefix="$" />
      <InputRow label="Monthly mortgage" value={mortgage} onChange={setMortgage} prefix="$" />
      <div className="pt-2 border-t space-y-1">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Cash-on-cash return</span>
          <span className={`font-semibold ${result.cashOnCashReturn >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
            {result.cashOnCashReturn.toFixed(1)}%
          </span>
        </div>
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Annual cash flow</span>
          <span>${fmt(result.annualCashFlow)}</span>
        </div>
      </div>
    </div>
  );
}

export default function CalculatorCards() {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Calculators</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MortgageCard />
        <AffordabilityCard />
        <RoiCard />
      </div>
      <p className="text-xs text-muted-foreground">
        Estimates only. Actual rates, taxes, and insurance vary. Contact us for a personalized analysis.
      </p>
    </div>
  );
}
