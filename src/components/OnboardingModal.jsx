import React, { useState, useMemo } from 'react';
import {
  Sparkles,
  CircleDollarSign,
  Check,
  ArrowRight,
  ArrowLeft,
  Calculator,
  PiggyBank,
  X,
} from 'lucide-react';
import { COMMON_BILL_TEMPLATES, CURRENCIES, getCategoryMeta } from '../data/defaultData';
import {
  calculateMalaysiaNetSalary,
  formatMoney,
  formatMonthKey,
  getToday,
  ordinal,
} from '../utils/dateUtils';

export default function OnboardingModal({
  initialSalary,
  onClose,
  onComplete,
}) {
  const [step, setStep] = useState(1);

  // Step 1: Salary & Payday
  const [currency, setCurrency] = useState(initialSalary?.currency || 'MYR');
  const [employer, setEmployer] = useState(
    initialSalary?.employer || 'Monthly Take-Home Salary'
  );
  const [salaryAmount, setSalaryAmount] = useState(
    initialSalary?.amount > 0 ? initialSalary.amount : 5500
  );
  const [payday, setPayday] = useState(initialSalary?.day || 25);

  // Optional Gross-to-Net helper in Step 1
  const [showGrossCalc, setShowGrossCalc] = useState(false);
  const [grossInput, setGrossInput] = useState(6200);
  const [epfRate, setEpfRate] = useState(11);
  const netCalc = useMemo(
    () => calculateMalaysiaNetSalary(grossInput, epfRate, 0),
    [grossInput, epfRate]
  );

  // Step 2: Bill templates
  const [billItems, setBillItems] = useState(() =>
    COMMON_BILL_TEMPLATES.map((tpl) => ({
      ...tpl,
      selected: Boolean(tpl.defaultSelected),
    }))
  );

  // Step 3: Savings Goal
  const [savingsPercent, setSavingsPercent] = useState(
    initialSalary?.savingsTargetPercent ?? 20
  );

  const selectedBills = billItems.filter((b) => b.selected);
  const totalSelectedBills = selectedBills.reduce(
    (s, b) => s + (Number(b.amount) || 0),
    0
  );
  const numericSalary = Math.max(0, Number(salaryAmount) || 0);
  const remainingAfterBills = numericSalary - totalSelectedBills;
  const targetSavingsAmt = (numericSalary * savingsPercent) / 100;

  function toggleBill(key) {
    setBillItems((prev) =>
      prev.map((item) =>
        item.key === key ? { ...item, selected: !item.selected } : item
      )
    );
  }

  function updateBillField(key, field, value) {
    setBillItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, [field]: value } : item))
    );
  }

  function handleFinish() {
    const today = getToday();
    const anchorMonth = formatMonthKey(today.getFullYear(), today.getMonth());
    const createdPayments = selectedBills.map((b, idx) => ({
      id: `pay-${b.key}-${Date.now()}-${idx}`,
      name: b.name,
      amount: Math.max(0, Number(b.amount) || 0),
      dueDay: Math.min(31, Math.max(1, Math.round(Number(b.dueDay) || 1))),
      category: b.category,
      frequency: 'monthly',
      isVariable: Boolean(b.isVariable),
      isInstallment: Boolean(b.isInstallment),
      installmentTotal: b.isInstallment ? Number(b.installmentTotal || 60) : undefined,
      installmentCurrent: b.isInstallment ? Number(b.installmentCurrent || 1) : undefined,
      installmentAnchorMonth: b.isInstallment ? anchorMonth : undefined,
      notes: b.isVariable ? 'Variable monthly bill' : '',
    }));

    onComplete({
      salary: {
        amount: numericSalary,
        day: Math.min(31, Math.max(1, Math.round(Number(payday) || 25))),
        currency,
        employer: employer.trim() || 'Monthly Salary',
        savingsTargetPercent: savingsPercent,
        history: initialSalary?.history || [],
      },
      payments: createdPayments,
    });
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card onboarding-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
        onClick={(e) => e.stopPropagation()}
      >
        {onClose && (
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Close setup wizard"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        )}

        {/* Step Progress Header */}
        <div className="onboarding-progress-bar">
          {[
            { num: 1, label: 'Salary & Payday' },
            { num: 2, label: 'Monthly Bills' },
            { num: 3, label: 'Savings Goal' },
          ].map((s) => (
            <div
              key={s.num}
              className={`onb-step-pill ${step === s.num ? 'active' : ''} ${
                step > s.num ? 'done' : ''
              }`}
            >
              <span className="onb-step-circle">
                {step > s.num ? <Check size={12} /> : s.num}
              </span>
              <span>{s.label}</span>
            </div>
          ))}
        </div>

        {step === 1 && (
          <div className="onb-body">
            <div className="modal-header-block">
              <div className="modal-badge-icon teal">
                <CircleDollarSign size={20} />
              </div>
              <div>
                <span className="section-eyebrow">STEP 1 OF 3 · 30-SEC PERSONAL SETUP</span>
                <h2 id="onboarding-title">What&rsquo;s your monthly take-home pay?</h2>
              </div>
            </div>

            <div className="modal-form">
              <div className="field-row-2">
                <div className="field-group">
                  <label htmlFor="onb-salary">Net Monthly Salary ({currency})</label>
                  <input
                    id="onb-salary"
                    type="number"
                    min="0"
                    step="0.01"
                    value={salaryAmount}
                    onChange={(e) => setSalaryAmount(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="onb-payday">Payday of Month</label>
                  <select
                    id="onb-payday"
                    value={payday}
                    onChange={(e) => setPayday(Number(e.target.value))}
                  >
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                      <option key={d} value={d}>
                        Every {ordinal(d)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row-2">
                <div className="field-group">
                  <label htmlFor="onb-currency">Currency</label>
                  <select
                    id="onb-currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field-group">
                  <label htmlFor="onb-emp">Income Label</label>
                  <input
                    id="onb-emp"
                    type="text"
                    maxLength={50}
                    value={employer}
                    onChange={(e) => setEmployer(e.target.value)}
                  />
                </div>
              </div>

              {currency === 'MYR' && (
                <div className="gross-net-helper-box">
                  <button
                    type="button"
                    className="gross-calc-toggle"
                    onClick={() => setShowGrossCalc(!showGrossCalc)}
                  >
                    <Calculator size={14} />
                    <span>
                      {showGrossCalc
                        ? 'Hide MYR Gross-to-Net (EPF / SOCSO / EIS) Calculator'
                        : 'Only know your Gross Salary? Calculate MYR Net Take-Home'}
                    </span>
                  </button>

                  {showGrossCalc && (
                    <div className="gross-calc-panel">
                      <div className="field-row-2">
                        <div className="field-group">
                          <label>Gross Salary (RM)</label>
                          <input
                            type="number"
                            min="0"
                            value={grossInput}
                            onChange={(e) => setGrossInput(e.target.value)}
                          />
                        </div>
                        <div className="field-group">
                          <label>Employee EPF (%)</label>
                          <select
                            value={epfRate}
                            onChange={(e) => setEpfRate(Number(e.target.value))}
                          >
                            <option value={11}>11% (Standard KWSP)</option>
                            <option value={9}>9%</option>
                            <option value={12}>12%</option>
                            <option value={0}>0% (Exempt)</option>
                          </select>
                        </div>
                      </div>
                      <div className="gross-deduction-pills">
                        <span>EPF: -{formatMoney(netCalc.epf, 'MYR')}</span>
                        <span>SOCSO: -{formatMoney(netCalc.socso, 'MYR')}</span>
                        <span>EIS: -{formatMoney(netCalc.eis, 'MYR')}</span>
                      </div>
                      <div className="gross-apply-row">
                        <div>
                          <small>Estimated Net Take-Home</small>
                          <strong>{formatMoney(netCalc.net, 'MYR')}</strong>
                        </div>
                        <button
                          type="button"
                          className="secondary-sm-btn"
                          onClick={() => {
                            setSalaryAmount(netCalc.net);
                            setShowGrossCalc(false);
                          }}
                        >
                          Use {formatMoney(netCalc.net, 'MYR')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="onb-actions-end">
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => setStep(2)}
                >
                  Next: Pick Your Bills <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="onb-body">
            <div className="modal-header-block">
              <div className="modal-badge-icon teal">
                <Sparkles size={20} />
              </div>
              <div>
                <span className="section-eyebrow">STEP 2 OF 3 · RECURRING COMMITMENTS</span>
                <h2>Tap the bills you pay each month</h2>
              </div>
            </div>

            <p className="card-helper-text" style={{ marginBottom: '10px' }}>
              Select your monthly commitments and adjust amounts or due dates right inline.
              You can always add, edit, or delete bills later.
            </p>

            <div className="onb-bills-grid">
              {billItems.map((item) => {
                const cat = getCategoryMeta(item.category);
                const CatIcon = cat.icon;
                return (
                  <div
                    key={item.key}
                    className={`onb-bill-card ${item.selected ? 'selected' : ''}`}
                  >
                    <button
                      type="button"
                      className="onb-bill-header"
                      onClick={() => toggleBill(item.key)}
                    >
                      <span className={`cat-avatar xs ${cat.tone}`}>
                        <CatIcon size={14} />
                      </span>
                      <div className="onb-bill-title">
                        <strong>{item.name}</strong>
                        <small>
                          {item.isVariable ? 'Variable bill' : 'Fixed monthly'}
                          {item.isInstallment ? ' · Loan installment' : ''}
                        </small>
                      </div>
                      <span className={`onb-check-box ${item.selected ? 'checked' : ''}`}>
                        {item.selected && <Check size={13} />}
                      </span>
                    </button>

                    {item.selected && (
                      <div className="onb-bill-inline-inputs">
                        <label>
                          <span>Amount ({currency})</span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.amount}
                            onChange={(e) =>
                              updateBillField(item.key, 'amount', e.target.value)
                            }
                          />
                        </label>
                        <label>
                          <span>Due Day</span>
                          <input
                            type="number"
                            min="1"
                            max="31"
                            value={item.dueDay}
                            onChange={(e) =>
                              updateBillField(item.key, 'dueDay', e.target.value)
                            }
                          />
                        </label>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="onb-live-summary">
              <div>
                <span>{selectedBills.length} bills selected</span>
                <strong>{formatMoney(totalSelectedBills, currency)} / mo</strong>
              </div>
              <div>
                <span>Remaining from Salary</span>
                <strong className={remainingAfterBills < 0 ? 'text-danger' : 'text-emerald'}>
                  {formatMoney(remainingAfterBills, currency)}
                </strong>
              </div>
            </div>

            <div className="onb-actions-split">
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setStep(1)}
              >
                <ArrowLeft size={15} /> Back
              </button>
              <button
                type="button"
                className="primary-btn"
                onClick={() => setStep(3)}
              >
                Next: Savings Target <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="onb-body">
            <div className="modal-header-block">
              <div className="modal-badge-icon teal">
                <PiggyBank size={20} />
              </div>
              <div>
                <span className="section-eyebrow">STEP 3 OF 3 · MONTHLY SAVINGS GOAL</span>
                <h2>Set your monthly savings target</h2>
              </div>
            </div>

            <div className="savings-goal-card">
              <div className="savings-goal-top">
                <span>Target Savings Rate</span>
                <strong>
                  {savingsPercent}% ({formatMoney(targetSavingsAmt, currency)} / month)
                </strong>
              </div>
              <input
                type="range"
                min="5"
                max="50"
                step="5"
                className="teal-range-slider"
                value={savingsPercent}
                onChange={(e) => setSavingsPercent(Number(e.target.value))}
              />
              <div className="onb-final-breakdown">
                <div className="onb-final-row">
                  <span>Monthly Net Salary</span>
                  <strong>{formatMoney(numericSalary, currency)}</strong>
                </div>
                <div className="onb-final-row">
                  <span>Scheduled Bills ({selectedBills.length})</span>
                  <strong>-{formatMoney(totalSelectedBills, currency)}</strong>
                </div>
                <div className="onb-final-row">
                  <span>Target Savings ({savingsPercent}%)</span>
                  <strong>-{formatMoney(targetSavingsAmt, currency)}</strong>
                </div>
                <div className="onb-final-row highlight">
                  <span>Flexible Spending Left</span>
                  <strong>
                    {formatMoney(remainingAfterBills - targetSavingsAmt, currency)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="onb-actions-split">
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setStep(2)}
              >
                <ArrowLeft size={15} /> Back
              </button>
              <button
                type="button"
                className="primary-btn"
                onClick={handleFinish}
              >
                Launch My Workspace <Sparkles size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
