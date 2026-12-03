import React from 'react';
import {
  CalendarDays,
  Wallet,
  TrendingUp,
  ArrowRight,
  Check,
  BellRing,
  AlertTriangle,
  Plus,
  CheckCircle2,
  Clock,
  Sparkles,
  X,
} from 'lucide-react';
import PaydayBanner from './PaydayBanner';
import { getCategoryMeta } from '../data/defaultData';
import {
  formatFullDate,
  formatMoney,
  formatMonthYear,
  formatShortDate,
} from '../utils/dateUtils';

export default function DashboardView({
  salary,
  salaryInfo,
  extraIncomeTotal = 0,
  currentMonthDate,
  currentOccurrences,
  billsBeforePayday,
  reminders,
  isSample,
  onDismissSample,
  onOpenOnboarding,
  onEditSalary,
  onConfirmSalaryReceived,
  salaryReceivedThisMonth,
  onAddPayment,
  onEditPayment,
  onTogglePaid,
  onNavigate,
}) {
  const currency = salary?.currency || 'MYR';
  const expectedSalary = Number(salary?.amount) || 0;
  const totalMonthlyIncome = expectedSalary + (Number(extraIncomeTotal) || 0);

  const totalMonthlyPayments = currentOccurrences.reduce((s, o) => s + o.amount, 0);
  const paidOccurrences = currentOccurrences.filter((o) => o.isPaid);
  const unpaidOccurrences = currentOccurrences.filter((o) => !o.isPaid);
  const overdueOccurrences = unpaidOccurrences.filter((o) => o.status === 'overdue');

  const totalPaid = paidOccurrences.reduce((s, o) => s + o.amount, 0);
  const totalUnpaid = unpaidOccurrences.reduce((s, o) => s + o.amount, 0);
  const remainingBalance = totalMonthlyIncome - totalMonthlyPayments;

  const paidPercent =
    totalMonthlyPayments > 0
      ? Math.round((totalPaid / totalMonthlyPayments) * 100)
      : 0;
  const countPercent =
    currentOccurrences.length > 0
      ? Math.round((paidOccurrences.length / currentOccurrences.length) * 100)
      : 0;

  // Sort unpaid occurrences: overdue first, then nearest upcoming
  const upcomingList = [...unpaidOccurrences].sort(
    (a, b) => a.dueDate.getTime() - b.dueDate.getTime()
  );

  return (
    <div className="view-stack">
      {isSample && (
        <div className="sample-notice">
          <div className="sample-notice-left">
            <Sparkles size={16} />
            <span>
              <strong>Sample MYR Workspace Loaded:</strong> Explore realistic salary, bills,
              reminders, calendar, and analytics—or customize with your own figures anytime.
            </span>
          </div>
          <div className="sample-notice-actions">
            {onOpenOnboarding && (
              <button type="button" className="secondary-sm-btn" onClick={onOpenOnboarding}>
                <Sparkles size={13} /> 30-Sec Personal Setup
              </button>
            )}
            <button type="button" className="link-btn" onClick={onEditSalary}>
              Customize Salary <ArrowRight size={13} />
            </button>
            <button
              type="button"
              className="icon-close-sm"
              aria-label="Dismiss sample banner"
              onClick={onDismissSample}
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {/* 4 Core KPI Summary Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Next Salary Date</span>
            <div className="kpi-icon emerald">
              <CalendarDays size={18} />
            </div>
          </div>
          <div className="kpi-value">
            {salaryInfo.daysUntil === 0
              ? 'Today!'
              : `${salaryInfo.daysUntil} ${salaryInfo.daysUntil === 1 ? 'day' : 'days'}`}
          </div>
          <div className="kpi-foot">
            <span>Arrives {formatFullDate(salaryInfo.nextDate)}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Expected Salary</span>
            <div className="kpi-icon blue">
              <TrendingUp size={18} />
            </div>
          </div>
          <div className="kpi-value">{formatMoney(totalMonthlyIncome, currency)}</div>
          <div className="kpi-foot">
            {extraIncomeTotal > 0 ? (
              <span>Includes +{formatMoney(extraIncomeTotal, currency)} extra income</span>
            ) : (
              <button type="button" className="kpi-inline-action" onClick={onEditSalary}>
                Edit monthly income <ArrowRight size={12} />
              </button>
            )}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Total Monthly Payments</span>
            <div className="kpi-icon indigo">
              <Wallet size={18} />
            </div>
          </div>
          <div className="kpi-value">{formatMoney(totalMonthlyPayments, currency)}</div>
          <div className="kpi-foot">
            <span>
              {currentOccurrences.length} scheduled in {formatMonthYear(currentMonthDate)}
            </span>
          </div>
        </div>

        <div className={`kpi-card ${remainingBalance < 0 ? 'negative-kpi' : ''}`}>
          <div className="kpi-header">
            <span className="kpi-label">Remaining Balance</span>
            <div className={`kpi-icon ${remainingBalance < 0 ? 'danger' : 'emerald'}`}>
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div className={`kpi-value ${remainingBalance < 0 ? 'text-danger' : 'text-emerald'}`}>
            {formatMoney(remainingBalance, currency)}
          </div>
          <div className="kpi-foot">
            <span>
              {totalMonthlyIncome > 0
                ? `${Math.round((remainingBalance / totalMonthlyIncome) * 100)}% left after all commitments`
                : 'Salary minus monthly bills'}
            </span>
          </div>
        </div>
      </div>

      {/* Special Payday Countdown Section */}
      <PaydayBanner
        salary={salary}
        salaryInfo={salaryInfo}
        billsBeforePayday={billsBeforePayday}
        monthlyRemaining={remainingBalance}
        onEditSalary={onEditSalary}
        onConfirmSalaryReceived={onConfirmSalaryReceived}
        salaryReceivedThisMonth={salaryReceivedThisMonth}
      />

      {/* Active Reminders Strip (Overdue, Today, 1-Day, 3-Day, Payday) */}
      {reminders.alerts.length > 0 && (
        <section className="card reminders-strip-card">
          <div className="card-head">
            <div className="card-title-group">
              <span className="section-eyebrow">ACTIONABLE REMINDERS</span>
              <h3>
                <BellRing size={18} className="inline-title-icon" /> Payment &amp; Salary Alerts
                <span className="count-pill danger">{reminders.alerts.length}</span>
              </h3>
            </div>
            <button
              type="button"
              className="ghost-sm-btn"
              onClick={() => onNavigate('Reminders')}
            >
              View all reminders <ArrowRight size={14} />
            </button>
          </div>

          <div className="alert-cards-grid">
            {reminders.alerts.slice(0, 4).map((alert) => (
              <div key={alert.id} className={`alert-mini-card ${alert.severity}`}>
                <div className="alert-mini-top">
                  <span className={`status-pill ${alert.severity}`}>{alert.badge}</span>
                  <strong className="alert-mini-amount">
                    {formatMoney(alert.amount, currency)}
                  </strong>
                </div>
                <strong className="alert-mini-title">{alert.title}</strong>
                <p className="alert-mini-desc">{alert.message}</p>
                {alert.occurrence ? (
                  <button
                    type="button"
                    className="alert-pay-btn"
                    onClick={() => onTogglePaid(alert.occurrence.occurrenceKey, alert.occurrence)}
                  >
                    <Check size={14} /> {alert.occurrence.isVariable ? 'Pay Exact' : 'Mark as Paid'}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="alert-pay-btn emerald"
                    onClick={onConfirmSalaryReceived}
                  >
                    <Check size={14} /> Confirm Received
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Lower Split: Upcoming Payments + Paid vs Unpaid Status */}
      <div className="dashboard-split">
        <section className="card">
          <div className="card-head">
            <div className="card-title-group">
              <span className="section-eyebrow">DUE SOON</span>
              <h3>Upcoming Payments</h3>
            </div>
            <div className="card-head-actions">
              <button type="button" className="secondary-sm-btn" onClick={onAddPayment}>
                <Plus size={14} /> Add Bill
              </button>
              <button
                type="button"
                className="ghost-sm-btn"
                onClick={() => onNavigate('Payments')}
              >
                All Payments <ArrowRight size={14} />
              </button>
            </div>
          </div>

          {upcomingList.length === 0 ? (
            <div className="empty-state-box">
              <div className="empty-badge">
                <CheckCircle2 size={24} />
              </div>
              <strong>All bills paid for {formatMonthYear(currentMonthDate)}!</strong>
              <p>You have zero unpaid commitments left this month. Great job staying ahead.</p>
            </div>
          ) : (
            <div className="payment-rows">
              {upcomingList.slice(0, 6).map((occ) => {
                const cat = getCategoryMeta(occ.category);
                const CatIcon = cat.icon;
                return (
                  <div className="payment-row" key={occ.occurrenceKey}>
                    <div className={`cat-avatar ${cat.tone}`}>
                      <CatIcon size={18} />
                    </div>
                    <div
                      className="payment-row-info clickable"
                      onClick={() => onEditPayment(occ.payment)}
                    >
                      <div className="payment-row-title">
                        <strong>{occ.name}</strong>
                        {occ.frequency !== 'monthly' && (
                          <span className="freq-chip">{occ.frequency}</span>
                        )}
                        {occ.isVariable && (
                          <span className="meta-chip variable">~ Variable</span>
                        )}
                        {occ.installmentInfo && (
                          <span className="meta-chip installment">
                            {occ.installmentInfo.current}/{occ.installmentInfo.total}
                          </span>
                        )}
                      </div>
                      <span className="payment-row-meta">
                        {occ.category} · Due {formatShortDate(occ.dueDate)}
                        {occ.notes ? ` · ${occ.notes}` : ''}
                      </span>
                    </div>

                    <div className="payment-row-right">
                      <strong className="payment-amount">
                        {occ.isVariable ? '~ ' : ''}
                        {formatMoney(occ.amount, currency)}
                      </strong>
                      <DueBadge occ={occ} />
                    </div>

                    <button
                      type="button"
                      className="mark-paid-circle"
                      title={occ.isVariable ? 'Enter exact paid amount' : 'Mark as paid'}
                      aria-label={`Mark ${occ.name} as paid`}
                      onClick={() => onTogglePaid(occ.occurrenceKey, occ)}
                    >
                      <Check size={15} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Paid vs Unpaid Overview Card */}
        <section className="card status-overview-card">
          <div className="card-head">
            <div className="card-title-group">
              <span className="section-eyebrow">PAYMENT STATUS</span>
              <h3>Paid vs Unpaid</h3>
            </div>
            <button
              type="button"
              className="ghost-sm-btn"
              onClick={() => onNavigate('Summary')}
            >
              Analytics <ArrowRight size={14} />
            </button>
          </div>

          <div className="paid-ring-container">
            <StatusDonut
              paidAmount={totalPaid}
              unpaidAmount={totalUnpaid - overdueOccurrences.reduce((s, o) => s + o.amount, 0)}
              overdueAmount={overdueOccurrences.reduce((s, o) => s + o.amount, 0)}
              paidCount={paidOccurrences.length}
              totalCount={currentOccurrences.length}
            />
          </div>

          <div className="status-progress-section">
            <div className="status-progress-labels">
              <span>Amount settled ({paidPercent}%)</span>
              <strong>
                {paidOccurrences.length} of {currentOccurrences.length} bills ({countPercent}%)
              </strong>
            </div>
            <div className="multi-progress-track">
              <div
                className="multi-progress-seg paid"
                style={{ width: `${paidPercent}%` }}
              />
            </div>
          </div>

          <div className="status-breakdown-list">
            <div className="status-breakdown-item">
              <div className="status-dot-label">
                <span className="legend-dot paid" />
                <div>
                  <strong>Paid</strong>
                  <small>{paidOccurrences.length} completed</small>
                </div>
              </div>
              <strong className="text-emerald">{formatMoney(totalPaid, currency)}</strong>
            </div>

            <div className="status-breakdown-item">
              <div className="status-dot-label">
                <span className="legend-dot unpaid" />
                <div>
                  <strong>Unpaid (Upcoming)</strong>
                  <small>
                    {unpaidOccurrences.length - overdueOccurrences.length} scheduled
                  </small>
                </div>
              </div>
              <strong>
                {formatMoney(
                  totalUnpaid - overdueOccurrences.reduce((s, o) => s + o.amount, 0),
                  currency
                )}
              </strong>
            </div>

            <div className="status-breakdown-item">
              <div className="status-dot-label">
                <span className="legend-dot overdue" />
                <div>
                  <strong>Overdue</strong>
                  <small>
                    {overdueOccurrences.length === 0
                      ? 'None overdue'
                      : `${overdueOccurrences.length} action needed`}
                  </small>
                </div>
              </div>
              <strong className={overdueOccurrences.length > 0 ? 'text-danger' : ''}>
                {formatMoney(
                  overdueOccurrences.reduce((s, o) => s + o.amount, 0),
                  currency
                )}
              </strong>
            </div>
          </div>

          {overdueOccurrences.length > 0 && (
            <div className="overdue-callout">
              <AlertTriangle size={16} />
              <span>
                You have <strong>{overdueOccurrences.length}</strong> overdue{' '}
                {overdueOccurrences.length === 1 ? 'payment' : 'payments'}. Settle or mark as
                paid above.
              </span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export function DueBadge({ occ }) {
  if (occ.isPaid) {
    return <span className="due-chip paid">Paid</span>;
  }
  if (occ.daysDiff < 0) {
    const late = Math.abs(occ.daysDiff);
    return (
      <span className="due-chip danger">
        {late}d overdue
      </span>
    );
  }
  if (occ.daysDiff === 0) {
    return <span className="due-chip warning">Due today</span>;
  }
  if (occ.daysDiff === 1) {
    return <span className="due-chip warning">Tomorrow</span>;
  }
  if (occ.daysDiff <= 3) {
    return <span className="due-chip info">In {occ.daysDiff} days</span>;
  }
  return (
    <span className="due-chip neutral">
      <Clock size={11} /> In {occ.daysDiff}d
    </span>
  );
}

function StatusDonut({ paidAmount, unpaidAmount, overdueAmount, paidCount, totalCount }) {
  const total = paidAmount + unpaidAmount + overdueAmount;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  const paidFrac = total > 0 ? paidAmount / total : 0;
  const unpaidFrac = total > 0 ? unpaidAmount / total : 0;
  const overdueFrac = total > 0 ? overdueAmount / total : 0;

  const paidLen = paidFrac * circumference;
  const unpaidLen = unpaidFrac * circumference;
  const overdueLen = overdueFrac * circumference;

  return (
    <div className="donut-center-wrap">
      <svg width="148" height="148" viewBox="0 0 148 148" className="donut-svg">
        <circle
          cx="74"
          cy="74"
          r={radius}
          fill="none"
          stroke="var(--track-bg)"
          strokeWidth="14"
        />
        {total > 0 && (
          <>
            {paidLen > 0 && (
              <circle
                cx="74"
                cy="74"
                r={radius}
                fill="none"
                stroke="#0d9488"
                strokeWidth="14"
                strokeDasharray={`${paidLen} ${circumference - paidLen}`}
                strokeDashoffset={0}
                transform="rotate(-90 74 74)"
                strokeLinecap={paidFrac === 1 ? 'round' : 'butt'}
              />
            )}
            {unpaidLen > 0 && (
              <circle
                cx="74"
                cy="74"
                r={radius}
                fill="none"
                stroke="#3b82f6"
                strokeWidth="14"
                strokeDasharray={`${unpaidLen} ${circumference - unpaidLen}`}
                strokeDashoffset={-paidLen}
                transform="rotate(-90 74 74)"
              />
            )}
            {overdueLen > 0 && (
              <circle
                cx="74"
                cy="74"
                r={radius}
                fill="none"
                stroke="#ef4444"
                strokeWidth="14"
                strokeDasharray={`${overdueLen} ${circumference - overdueLen}`}
                strokeDashoffset={-(paidLen + unpaidLen)}
                transform="rotate(-90 74 74)"
              />
            )}
          </>
        )}
      </svg>
      <div className="donut-center-label">
        <strong>
          {paidCount}/{totalCount}
        </strong>
        <span>Paid</span>
      </div>
    </div>
  );
}
