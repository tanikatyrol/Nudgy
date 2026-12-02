import React from 'react';
import {
  CalendarClock,
  CircleDollarSign,
  Receipt,
  PiggyBank,
  Sparkles,
  Pencil,
  CheckCircle2,
} from 'lucide-react';
import { formatFullDate, formatMoney, ordinal } from '../utils/dateUtils';

export default function PaydayBanner({
  salary,
  salaryInfo,
  billsBeforePayday,
  monthlyRemaining,
  onEditSalary,
  onConfirmSalaryReceived,
  salaryReceivedThisMonth,
}) {
  const currency = salary?.currency || 'MYR';
  const { nextDate, daysUntil, cycleProgress, expectedAmount } = salaryInfo;

  const headline =
    daysUntil === 0
      ? 'Your next salary arrives today!'
      : daysUntil === 1
      ? 'Your next salary arrives in 1 day!'
      : `Your next salary arrives in ${daysUntil} days!`;

  const subtitle =
    daysUntil === 0
      ? `Payday is here (${formatFullDate(nextDate)}). Confirm receipt to log it in your salary history.`
      : `Scheduled for the ${ordinal(salary.day)} of every month · ${cycleProgress}% through current pay cycle`;

  return (
    <section className="payday-hero" aria-label="Payday Countdown">
      <div className="payday-hero-glow" aria-hidden="true" />
      <div className="payday-hero-top">
        <div className="payday-badge-row">
          <span className="payday-live-pill">
            <span className="pulse-dot" />
            PAYDAY COUNTDOWN
          </span>
          <span className="payday-cycle-tag">
            Every {ordinal(salary.day)} of the month
          </span>
        </div>

        <div className="payday-actions">
          {!salaryReceivedThisMonth && (
            <button
              type="button"
              className="hero-ghost-btn"
              onClick={onConfirmSalaryReceived}
              title="Record this month's salary as received"
            >
              <CheckCircle2 size={15} />
              <span>Log Payday</span>
            </button>
          )}
          <button type="button" className="hero-edit-btn" onClick={onEditSalary}>
            <Pencil size={14} />
            <span>Edit Salary</span>
          </button>
        </div>
      </div>

      <div className="payday-hero-main">
        <div className="payday-headline-block">
          <h2 className="payday-headline">{headline}</h2>
          <p className="payday-subtitle">{subtitle}</p>
          <div className="payday-progress-wrap">
            <div className="payday-progress-bar">
              <div
                className="payday-progress-fill"
                style={{ width: `${cycleProgress}%` }}
              />
            </div>
            <div className="payday-progress-labels">
              <span>Last payday</span>
              <span>{daysUntil === 0 ? 'Arrives today' : `${daysUntil}d remaining`}</span>
            </div>
          </div>
        </div>

        <div className="payday-countdown-dial" aria-hidden="true">
          <div className="dial-inner">
            <strong>{daysUntil}</strong>
            <span>{daysUntil === 1 ? 'DAY' : 'DAYS'}</span>
          </div>
        </div>
      </div>

      <div className="payday-metrics-grid">
        <div className="payday-metric">
          <div className="payday-metric-icon">
            <CalendarClock size={17} />
          </div>
          <div>
            <span className="payday-metric-label">Expected Salary Date</span>
            <strong className="payday-metric-value">{formatFullDate(nextDate)}</strong>
            <small className="payday-metric-sub">
              {nextDate.toLocaleDateString('en-MY', { weekday: 'long' })}
            </small>
          </div>
        </div>

        <div className="payday-metric">
          <div className="payday-metric-icon">
            <CircleDollarSign size={17} />
          </div>
          <div>
            <span className="payday-metric-label">Expected Salary Amount</span>
            <strong className="payday-metric-value">
              {formatMoney(expectedAmount, currency)}
            </strong>
            <small className="payday-metric-sub">{salary.employer || 'Monthly income'}</small>
          </div>
        </div>

        <div className="payday-metric">
          <div className="payday-metric-icon">
            <Receipt size={17} />
          </div>
          <div>
            <span className="payday-metric-label">Total Bills Before Next Payday</span>
            <strong className="payday-metric-value">
              {formatMoney(billsBeforePayday.totalAmount, currency)}
            </strong>
            <small className="payday-metric-sub">
              {billsBeforePayday.bills.length}{' '}
              {billsBeforePayday.bills.length === 1 ? 'unpaid bill' : 'unpaid bills'} due before{' '}
              {nextDate.toLocaleDateString('en-MY', { day: 'numeric', month: 'short' })}
            </small>
          </div>
        </div>

        <div className="payday-metric highlight">
          <div className="payday-metric-icon">
            <PiggyBank size={17} />
          </div>
          <div>
            <span className="payday-metric-label">Estimated Remaining After Bills</span>
            <strong className="payday-metric-value">
              {formatMoney(monthlyRemaining, currency)}
            </strong>
            <small className="payday-metric-sub">
              <Sparkles size={11} style={{ display: 'inline', verticalAlign: '-1px' }} />{' '}
              {expectedAmount > 0
                ? `${Math.max(0, Math.round((monthlyRemaining / expectedAmount) * 100))}% of salary free after monthly bills`
                : 'Set salary to calculate surplus'}
            </small>
          </div>
        </div>
      </div>
    </section>
  );
}
