import React, { useState, useMemo } from 'react';
import {
  CircleDollarSign,
  CalendarClock,
  CheckCircle2,
  Plus,
  Trash2,
  Sparkles,
  History,
  Save,
  Calculator,
  TrendingUp,
} from 'lucide-react';
import { CURRENCIES } from '../data/defaultData';
import {
  calculateMalaysiaNetSalary,
  formatDateISO,
  formatFullDate,
  formatMoney,
  formatMonthKey,
  formatMonthYear,
  getExtraIncomesForMonth,
  getUpcomingSalarySchedule,
  ordinal,
  parseDateISO,
} from '../utils/dateUtils';

export default function SalaryView({
  salary,
  salaryInfo,
  extraIncomes = [],
  today,
  onSaveSalary,
  onAddSalaryRecord,
  onDeleteSalaryRecord,
  onAddExtraIncome,
  onDeleteExtraIncome,
}) {
  const [form, setForm] = useState({
    amount: salary.amount ?? 6000,
    day: salary.day ?? 25,
    currency: salary.currency || 'MYR',
    employer: salary.employer || 'Primary Monthly Salary',
  });

  // MYR Gross-to-Net Calculator state
  const [showGrossCalc, setShowGrossCalc] = useState(false);
  const [grossVal, setGrossVal] = useState(6800);
  const [epfPercent, setEpfPercent] = useState(11);
  const [pcbVal, setPcbVal] = useState(0);
  const netResult = useMemo(
    () => calculateMalaysiaNetSalary(grossVal, epfPercent, pcbVal),
    [grossVal, epfPercent, pcbVal]
  );

  // Extra income / bonus state
  const currentMonthKey = formatMonthKey(today.getFullYear(), today.getMonth());
  const { items: currentExtraItems, total: currentExtraTotal } = useMemo(
    () => getExtraIncomesForMonth(extraIncomes, currentMonthKey),
    [extraIncomes, currentMonthKey]
  );
  const [showAddExtra, setShowAddExtra] = useState(false);
  const [extraForm, setExtraForm] = useState({
    label: '',
    amount: '',
  });

  const [showAddHistory, setShowAddHistory] = useState(false);
  const [histForm, setHistForm] = useState({
    dateISO: formatDateISO(today),
    amount: salary.amount ?? 6000,
    note: 'Monthly salary credited',
  });

  const currency = salary.currency || 'MYR';
  const upcomingSchedule = getUpcomingSalarySchedule(salary, 6, today);
  const historyList = [...(salary.history || [])].sort((a, b) =>
    b.dateISO.localeCompare(a.dateISO)
  );
  const totalLoggedIncome = historyList.reduce((s, r) => s + (Number(r.amount) || 0), 0);

  function handleSaveConfig(e) {
    e.preventDefault();
    onSaveSalary({
      ...salary,
      amount: Math.max(0, Number(form.amount) || 0),
      day: Math.min(31, Math.max(1, Math.round(Number(form.day) || 25))),
      currency: form.currency,
      employer: form.employer.trim() || 'Monthly Salary',
    });
  }

  function handleAddRecord(e) {
    e.preventDefault();
    const d = parseDateISO(histForm.dateISO);
    onAddSalaryRecord({
      id: `sal-${Date.now()}`,
      dateISO: histForm.dateISO,
      monthKey: formatMonthKey(d.getFullYear(), d.getMonth()),
      amount: Math.max(0, Number(histForm.amount) || 0),
      note: histForm.note.trim() || 'Monthly salary received',
      status: 'Received',
    });
    setShowAddHistory(false);
  }

  function handleSaveExtraIncome(e) {
    e.preventDefault();
    if (!extraForm.label.trim() || !onAddExtraIncome) return;
    onAddExtraIncome({
      id: `extra-${Date.now()}`,
      monthKey: currentMonthKey,
      dateISO: formatDateISO(today),
      label: extraForm.label.trim(),
      amount: Math.max(0, Number(extraForm.amount) || 0),
    });
    setExtraForm({ label: '', amount: '' });
    setShowAddExtra(false);
  }

  const countdownLabel =
    salaryInfo.daysUntil === 0
      ? 'Payday is today!'
      : salaryInfo.daysUntil === 1
      ? '1 day until payday'
      : `${salaryInfo.daysUntil} days until payday`;

  return (
    <div className="view-stack">
      {/* Top Hero Countdown Banner */}
      <section className="salary-mgmt-banner card">
        <div className="salary-mgmt-left">
          <span className="section-eyebrow">PAYDAY TRACKER</span>
          <h2>{countdownLabel}</h2>
          <p>
            Next expected salary of{' '}
            <strong>{formatMoney(salaryInfo.expectedAmount, currency)}</strong> arrives on{' '}
            <strong>{formatFullDate(salaryInfo.nextDate)}</strong> (every{' '}
            {ordinal(salary.day)} of the month).
          </p>
        </div>
        <div className="salary-mgmt-stats">
          <div className="sal-stat-box">
            <span>Base Salary</span>
            <strong>{formatMoney(salaryInfo.expectedAmount, currency)}</strong>
          </div>
          <div className="sal-stat-box">
            <span>Extra This Month</span>
            <strong>{formatMoney(currentExtraTotal, currency)}</strong>
          </div>
          <div className="sal-stat-box">
            <span>Historical Logged</span>
            <strong>{formatMoney(totalLoggedIncome, currency)}</strong>
          </div>
        </div>
      </section>

      <div className="dashboard-split">
        {/* Salary Settings Form */}
        <section className="card">
          <div className="card-head">
            <div className="card-title-group">
              <span className="section-eyebrow">INCOME CONFIGURATION</span>
              <h3>
                <CircleDollarSign size={18} className="inline-title-icon" /> Salary Settings
              </h3>
            </div>
          </div>

          <form className="settings-form" onSubmit={handleSaveConfig}>
            <div className="field-group">
              <label htmlFor="sal-employer">Income Label / Employer</label>
              <input
                id="sal-employer"
                type="text"
                maxLength={60}
                placeholder="e.g. Monthly Salary"
                value={form.employer}
                onChange={(e) => setForm({ ...form, employer: e.target.value })}
              />
            </div>

            <div className="field-row-2">
              <div className="field-group">
                <label htmlFor="sal-amount">Net Monthly Salary ({form.currency})</label>
                <input
                  id="sal-amount"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                />
              </div>

              <div className="field-group">
                <label htmlFor="sal-day">Salary Payment Day (1–31)</label>
                <input
                  id="sal-day"
                  type="number"
                  min="1"
                  max="31"
                  required
                  value={form.day}
                  onChange={(e) => setForm({ ...form, day: e.target.value })}
                />
              </div>
            </div>

            {form.currency === 'MYR' && (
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
                      : 'Calculate MYR Net Salary from Gross (EPF / SOCSO / EIS)'}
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
                          value={grossVal}
                          onChange={(e) => setGrossVal(e.target.value)}
                        />
                      </div>
                      <div className="field-group">
                        <label>EPF Employee %</label>
                        <select
                          value={epfPercent}
                          onChange={(e) => setEpfPercent(Number(e.target.value))}
                        >
                          <option value={11}>11% (Standard KWSP)</option>
                          <option value={9}>9%</option>
                          <option value={12}>12%</option>
                          <option value={0}>0% (Exempt)</option>
                        </select>
                      </div>
                    </div>
                    <div className="field-group">
                      <label>Optional Monthly PCB / Tax (RM)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={pcbVal}
                        onChange={(e) => setPcbVal(e.target.value)}
                      />
                    </div>
                    <div className="gross-deduction-pills">
                      <span>EPF: -{formatMoney(netResult.epf, 'MYR')}</span>
                      <span>SOCSO: -{formatMoney(netResult.socso, 'MYR')}</span>
                      <span>EIS: -{formatMoney(netResult.eis, 'MYR')}</span>
                      {netResult.pcb > 0 && (
                        <span>PCB: -{formatMoney(netResult.pcb, 'MYR')}</span>
                      )}
                    </div>
                    <div className="gross-apply-row">
                      <div>
                        <small>Estimated Net Take-Home</small>
                        <strong>{formatMoney(netResult.net, 'MYR')}</strong>
                      </div>
                      <button
                        type="button"
                        className="secondary-sm-btn"
                        onClick={() => {
                          setForm({ ...form, amount: netResult.net });
                          setShowGrossCalc(false);
                        }}
                      >
                        Apply {formatMoney(netResult.net, 'MYR')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="field-group">
              <label htmlFor="sal-currency">Default Currency</label>
              <select
                id="sal-currency"
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <small className="field-hint">
                Short months (28, 29, or 30 days) automatically schedule payday on the last
                day of that month.
              </small>
            </div>

            <button type="submit" className="primary-btn full-width">
              <Save size={16} /> Update Salary Settings
            </button>
          </form>

          {/* Next 6 Paydays Schedule */}
          <div className="upcoming-paydays-box">
            <h4>
              <CalendarClock size={15} /> Upcoming 6-Month Payday Schedule
            </h4>
            <div className="payday-mini-table">
              {upcomingSchedule.map((item) => (
                <div key={item.monthKey} className="payday-mini-row">
                  <div>
                    <strong>{formatFullDate(item.date)}</strong>
                    {item.clampedFromShortMonth && (
                      <span className="clamped-hint">
                        Adjusted from {ordinal(item.configuredDay)}
                      </span>
                    )}
                  </div>
                  <span className="payday-mini-countdown">
                    {item.daysUntil === 0
                      ? 'Today'
                      : `In ${item.daysUntil} ${item.daysUntil === 1 ? 'day' : 'days'}`}
                  </span>
                  <strong>{formatMoney(salary.amount, currency)}</strong>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right Column: Extra Income This Month + Previous Salary Payments History */}
        <div className="view-stack">
          <section className="card">
            <div className="card-head">
              <div className="card-title-group">
                <span className="section-eyebrow">SIDE INCOME &amp; BONUSES</span>
                <h3>
                  <TrendingUp size={18} className="inline-title-icon" /> Extra Income ·{' '}
                  {formatMonthYear(today)}
                </h3>
              </div>
              <button
                type="button"
                className="secondary-sm-btn"
                onClick={() => setShowAddExtra(!showAddExtra)}
              >
                <Plus size={14} /> {showAddExtra ? 'Cancel' : 'Add Bonus / Side Income'}
              </button>
            </div>

            <p className="card-helper-text">
              Log freelance payouts, commissions, allowances, or bonuses for this month —
              automatically included in your Remaining Balance.
            </p>

            {showAddExtra && (
              <form className="inline-record-form" onSubmit={handleSaveExtraIncome}>
                <div className="field-row-2">
                  <div className="field-group">
                    <label htmlFor="ext-label">Income Source</label>
                    <input
                      id="ext-label"
                      type="text"
                      required
                      maxLength={60}
                      placeholder="e.g. Freelance Project, Bonus"
                      value={extraForm.label}
                      onChange={(e) =>
                        setExtraForm({ ...extraForm, label: e.target.value })
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="ext-amt">Amount ({currency})</label>
                    <input
                      id="ext-amt"
                      type="number"
                      required
                      min="0.01"
                      step="0.01"
                      placeholder="0.00"
                      value={extraForm.amount}
                      onChange={(e) =>
                        setExtraForm({ ...extraForm, amount: e.target.value })
                      }
                    />
                  </div>
                </div>
                <button type="submit" className="primary-btn full-width">
                  <Plus size={15} /> Add Extra Income
                </button>
              </form>
            )}

            {currentExtraItems.length === 0 ? (
              <div className="empty-state-box compact">
                <span>No extra income logged for {formatMonthYear(today)} yet.</span>
              </div>
            ) : (
              <div className="salary-history-list">
                {currentExtraItems.map((item) => (
                  <div key={item.id} className="salary-history-row">
                    <div className="sal-hist-icon">
                      <TrendingUp size={16} />
                    </div>
                    <div className="sal-hist-info">
                      <strong>{item.label}</strong>
                      <span>Added for {formatMonthYear(today)}</span>
                    </div>
                    <div className="sal-hist-right">
                      <strong className="text-emerald">
                        + {formatMoney(item.amount, currency)}
                      </strong>
                    </div>
                    {onDeleteExtraIncome && (
                      <button
                        type="button"
                        className="icon-action-btn danger"
                        aria-label="Delete extra income"
                        onClick={() => onDeleteExtraIncome(item.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <div className="card-head">
              <div className="card-title-group">
                <span className="section-eyebrow">PAYMENT LOG</span>
                <h3>
                  <History size={18} className="inline-title-icon" /> Previous Salary
                  Payments
                </h3>
              </div>
              <button
                type="button"
                className="secondary-sm-btn"
                onClick={() => {
                  setHistForm({
                    dateISO: formatDateISO(today),
                    amount: salary.amount ?? 6000,
                    note: 'Monthly salary credited',
                  });
                  setShowAddHistory(!showAddHistory);
                }}
              >
                <Plus size={14} /> {showAddHistory ? 'Cancel' : 'Record Salary'}
              </button>
            </div>

            {showAddHistory && (
              <form className="inline-record-form" onSubmit={handleAddRecord}>
                <div className="field-row-2">
                  <div className="field-group">
                    <label htmlFor="hist-date">Date Received</label>
                    <input
                      id="hist-date"
                      type="date"
                      required
                      value={histForm.dateISO}
                      onChange={(e) =>
                        setHistForm({ ...histForm, dateISO: e.target.value })
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="hist-amt">Amount ({currency})</label>
                    <input
                      id="hist-amt"
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={histForm.amount}
                      onChange={(e) =>
                        setHistForm({ ...histForm, amount: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="field-group">
                  <label htmlFor="hist-note">Notes / Bonus Details</label>
                  <input
                    id="hist-note"
                    type="text"
                    maxLength={80}
                    placeholder="e.g. Monthly salary + allowance"
                    value={histForm.note}
                    onChange={(e) => setHistForm({ ...histForm, note: e.target.value })}
                  />
                </div>
                <button type="submit" className="primary-btn full-width">
                  <CheckCircle2 size={15} /> Save Salary Record
                </button>
              </form>
            )}

            {historyList.length === 0 ? (
              <div className="empty-state-box compact">
                <div className="empty-badge">
                  <Sparkles size={20} />
                </div>
                <strong>No previous salary records yet</strong>
                <p>Record each payday to track your actual monthly earnings over time.</p>
              </div>
            ) : (
              <div className="salary-history-list">
                {historyList.map((entry) => {
                  const d = parseDateISO(entry.dateISO);
                  return (
                    <div key={entry.id} className="salary-history-row">
                      <div className="sal-hist-icon">
                        <CheckCircle2 size={18} />
                      </div>
                      <div className="sal-hist-info">
                        <strong>{formatFullDate(d)}</strong>
                        <span>{entry.note || 'Monthly salary received'}</span>
                      </div>
                      <div className="sal-hist-right">
                        <strong className="text-emerald">
                          + {formatMoney(entry.amount, currency)}
                        </strong>
                        <span className="due-chip paid">{entry.status || 'Received'}</span>
                      </div>
                      <button
                        type="button"
                        className="icon-action-btn danger"
                        aria-label="Delete salary record"
                        title="Delete record"
                        onClick={() => onDeleteSalaryRecord(entry.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
