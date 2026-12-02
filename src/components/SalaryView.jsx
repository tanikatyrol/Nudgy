import React, { useState } from 'react';
import {
  CircleDollarSign,
  CalendarClock,
  CheckCircle2,
  Plus,
  Trash2,
  Sparkles,
  History,
  Save,
} from 'lucide-react';
import { CURRENCIES } from '../data/defaultData';
import {
  formatDateISO,
  formatFullDate,
  formatMoney,
  formatMonthKey,
  getUpcomingSalarySchedule,
  ordinal,
  parseDateISO,
} from '../utils/dateUtils';

export default function SalaryView({
  salary,
  salaryInfo,
  today,
  onSaveSalary,
  onAddSalaryRecord,
  onDeleteSalaryRecord,
}) {
  const [form, setForm] = useState({
    amount: salary.amount ?? 6000,
    day: salary.day ?? 25,
    currency: salary.currency || 'MYR',
    employer: salary.employer || 'Primary Monthly Salary',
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
            <span>Expected Salary</span>
            <strong>{formatMoney(salaryInfo.expectedAmount, currency)}</strong>
          </div>
          <div className="sal-stat-box">
            <span>Next Payday</span>
            <strong>{formatFullDate(salaryInfo.nextDate)}</strong>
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
                <label htmlFor="sal-amount">Monthly Salary Amount ({form.currency})</label>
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

        {/* Previous Salary Payments History */}
        <section className="card">
          <div className="card-head">
            <div className="card-title-group">
              <span className="section-eyebrow">PAYMENT LOG</span>
              <h3>
                <History size={18} className="inline-title-icon" /> Previous Salary Payments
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
  );
}
