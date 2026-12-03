import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Receipt,
  CheckCircle2,
  Clock,
  Wallet,
  Percent,
  PiggyBank,
  TrendingUp,
} from 'lucide-react';
import { CATEGORIES, getCategoryMeta } from '../data/defaultData';
import {
  formatMoney,
  formatMonthKey,
  formatMonthYear,
  getExtraIncomesForMonth,
  getOccurrencesForMonth,
} from '../utils/dateUtils';

export default function SummaryView({
  salary,
  extraIncomes = [],
  payments,
  paidOccurrences,
  selectedMonth,
  onChangeMonth,
  today,
  onUpdateSavingsTarget,
}) {
  const [hoveredSlice, setHoveredSlice] = useState(null);
  const currency = salary?.currency || 'MYR';
  const baseSalary = Number(salary?.amount) || 0;
  const viewedMonthKey = formatMonthKey(
    selectedMonth.getFullYear(),
    selectedMonth.getMonth()
  );
  const { total: extraIncomeTotal } = useMemo(
    () => getExtraIncomesForMonth(extraIncomes, viewedMonthKey),
    [extraIncomes, viewedMonthKey]
  );
  const monthlySalary = baseSalary + extraIncomeTotal;
  const savingsTargetPercent = Number(salary?.savingsTargetPercent ?? 20);

  const occurrences = useMemo(
    () =>
      getOccurrencesForMonth(
        payments,
        paidOccurrences,
        selectedMonth.getFullYear(),
        selectedMonth.getMonth(),
        today
      ),
    [payments, paidOccurrences, selectedMonth, today]
  );

  const totalFixedExpenses = occurrences.reduce((s, o) => s + o.amount, 0);
  const totalPaidExpenses = occurrences
    .filter((o) => o.isPaid)
    .reduce((s, o) => s + o.amount, 0);
  const totalOutstanding = totalFixedExpenses - totalPaidExpenses;
  const remainingBalance = monthlySalary - totalFixedExpenses;
  const percentSpent =
    monthlySalary > 0 ? Math.min(999, (totalFixedExpenses / monthlySalary) * 100) : 0;

  // Monthly savings estimate: recommended target vs actual available surplus
  const targetSavingsAmount = (monthlySalary * savingsTargetPercent) / 100;
  const estimatedMonthlySavings = Math.max(0, remainingBalance);
  const discretionaryAfterSavingsGoal = Math.max(
    0,
    remainingBalance - targetSavingsAmount
  );

  // Category aggregation
  const categoryBreakdown = useMemo(() => {
    const sums = {};
    for (const occ of occurrences) {
      sums[occ.category] = (sums[occ.category] || 0) + occ.amount;
    }
    return CATEGORIES.map((cat) => ({
      ...cat,
      amount: sums[cat.id] || 0,
      shareOfSalary: monthlySalary > 0 ? ((sums[cat.id] || 0) / monthlySalary) * 100 : 0,
      shareOfBills:
        totalFixedExpenses > 0 ? ((sums[cat.id] || 0) / totalFixedExpenses) * 100 : 0,
    }))
      .filter((c) => c.amount > 0)
      .sort((a, b) => b.amount - a.amount);
  }, [occurrences, monthlySalary, totalFixedExpenses]);

  // Slices for "Where Your Salary Goes" Donut Chart
  const donutSlices = useMemo(() => {
    const slices = categoryBreakdown.map((c) => ({
      id: c.id,
      label: c.label,
      amount: c.amount,
      color: c.color,
    }));
    if (remainingBalance > 0) {
      slices.push({
        id: 'remaining',
        label: 'Remaining / Savings Potential',
        amount: remainingBalance,
        color: '#14b8a6',
      });
    }
    return slices;
  }, [categoryBreakdown, remainingBalance]);

  const totalChartBase = Math.max(monthlySalary, totalFixedExpenses, 1);

  return (
    <div className="view-stack">
      {/* Month Header */}
      <div className="calendar-topbar card">
        <div className="month-navigator-box">
          <button
            type="button"
            className="nav-arrow-btn"
            aria-label="Previous month"
            onClick={() =>
              onChangeMonth(
                new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() - 1, 1)
              )
            }
          >
            <ChevronLeft size={18} />
          </button>
          <div className="month-nav-title">
            <strong>Financial Overview · {formatMonthYear(selectedMonth)}</strong>
            <span>Complete breakdown of income, fixed bills, and savings capacity</span>
          </div>
          <button
            type="button"
            className="nav-arrow-btn"
            aria-label="Next month"
            onClick={() =>
              onChangeMonth(
                new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() + 1, 1)
              )
            }
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="summary-health-badge">
          <TrendingUp size={16} />
          <span>
            {percentSpent <= 50
              ? 'Healthy Bill Ratio (≤ 50% of income)'
              : percentSpent <= 75
              ? 'Moderate Commitments (50%–75% of income)'
              : 'High Bill Load (> 75% of income)'}
          </span>
        </div>
      </div>

      {/* 7 Required Financial Summary Metrics */}
      <div className="summary-metrics-grid">
        <MetricTile
          icon={CircleDollarSign}
          tone="blue"
          label="Monthly Income"
          value={formatMoney(monthlySalary, currency)}
          sub={
            extraIncomeTotal > 0
              ? `Includes +${formatMoney(extraIncomeTotal, currency)} extra`
              : 'Expected monthly salary'
          }
        />
        <MetricTile
          icon={Receipt}
          tone="indigo"
          label="Total Fixed Expenses"
          value={formatMoney(totalFixedExpenses, currency)}
          sub={`${occurrences.length} recurring commitments`}
        />
        <MetricTile
          icon={CheckCircle2}
          tone="emerald"
          label="Total Paid Expenses"
          value={formatMoney(totalPaidExpenses, currency)}
          sub={`${occurrences.filter((o) => o.isPaid).length} payments settled`}
        />
        <MetricTile
          icon={Clock}
          tone="amber"
          label="Total Outstanding Payments"
          value={formatMoney(totalOutstanding, currency)}
          sub={`${occurrences.filter((o) => !o.isPaid).length} remaining this month`}
        />
        <MetricTile
          icon={Wallet}
          tone={remainingBalance >= 0 ? 'emerald' : 'danger'}
          label="Remaining Balance"
          value={formatMoney(remainingBalance, currency)}
          sub="Salary minus fixed expenses"
        />
        <MetricTile
          icon={Percent}
          tone={percentSpent > 75 ? 'danger' : 'violet'}
          label="Percentage of Salary Spent"
          value={`${percentSpent.toFixed(1)}%`}
          sub={`${Math.max(0, 100 - percentSpent).toFixed(1)}% unallocated`}
        />
        <MetricTile
          icon={PiggyBank}
          tone="emerald"
          label="Monthly Savings Estimate"
          value={formatMoney(estimatedMonthlySavings, currency)}
          sub={`Target (${savingsTargetPercent}%): ${formatMoney(targetSavingsAmount, currency)}`}
          wide
        />
      </div>

      {/* Salary Allocation Stacked Bar */}
      <section className="card">
        <div className="card-head">
          <div className="card-title-group">
            <span className="section-eyebrow">INCOME ALLOCATION</span>
            <h3>How Your {formatMoney(monthlySalary, currency)} Salary Is Allocated</h3>
          </div>
          <span className="subtle-stat-tag">{percentSpent.toFixed(1)}% committed to bills</span>
        </div>

        <div className="allocation-bar">
          <div
            className="alloc-seg paid"
            style={{ width: `${Math.min(100, (totalPaidExpenses / totalChartBase) * 100)}%` }}
            title={`Paid Bills: ${formatMoney(totalPaidExpenses, currency)}`}
          />
          <div
            className="alloc-seg outstanding"
            style={{ width: `${Math.min(100, (totalOutstanding / totalChartBase) * 100)}%` }}
            title={`Outstanding Bills: ${formatMoney(totalOutstanding, currency)}`}
          />
          {remainingBalance > 0 && (
            <div
              className="alloc-seg savings"
              style={{
                width: `${Math.min(100, (remainingBalance / totalChartBase) * 100)}%`,
              }}
              title={`Remaining Balance: ${formatMoney(remainingBalance, currency)}`}
            />
          )}
        </div>

        <div className="allocation-legend">
          <div className="alloc-leg-item">
            <span className="legend-dot paid" />
            <span>Paid Expenses:</span>
            <strong>{formatMoney(totalPaidExpenses, currency)}</strong>
          </div>
          <div className="alloc-leg-item">
            <span className="legend-dot unpaid" />
            <span>Outstanding Bills:</span>
            <strong>{formatMoney(totalOutstanding, currency)}</strong>
          </div>
          <div className="alloc-leg-item">
            <span className="legend-dot savings-free" />
            <span>Remaining / Savings Surplus:</span>
            <strong>{formatMoney(Math.max(0, remainingBalance), currency)}</strong>
          </div>
        </div>
      </section>

      {/* Two Interactive Charts: Donut + Category Horizontal Bars */}
      <div className="charts-grid">
        <section className="card">
          <div className="card-head">
            <div className="card-title-group">
              <span className="section-eyebrow">VISUAL BREAKDOWN</span>
              <h3>Where Your Salary Goes</h3>
            </div>
          </div>

          <div className="salary-donut-layout">
            <SalaryDonutChart
              slices={donutSlices}
              currency={currency}
              hoveredSlice={hoveredSlice}
              onHover={setHoveredSlice}
              totalLabel={formatMoney(monthlySalary, currency)}
            />

            <div className="donut-slice-list">
              {donutSlices.map((slice) => {
                const pct =
                  totalChartBase > 0 ? ((slice.amount / totalChartBase) * 100).toFixed(1) : '0.0';
                return (
                  <div
                    key={slice.id}
                    className={`donut-slice-row ${hoveredSlice === slice.id ? 'hovered' : ''}`}
                    onMouseEnter={() => setHoveredSlice(slice.id)}
                    onMouseLeave={() => setHoveredSlice(null)}
                  >
                    <span
                      className="slice-swatch"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="slice-name">{slice.label}</span>
                    <span className="slice-pct">{pct}%</span>
                    <strong className="slice-amt">
                      {formatMoney(slice.amount, currency)}
                    </strong>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <div className="card-title-group">
              <span className="section-eyebrow">EXPENSE CATEGORIES</span>
              <h3>Fixed Bills by Category</h3>
            </div>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="empty-state-box compact">
              <strong>No expenses scheduled</strong>
              <p>Add recurring bills to see category distribution.</p>
            </div>
          ) : (
            <div className="category-bars-stack">
              {categoryBreakdown.map((cat) => {
                const CatIcon = getCategoryMeta(cat.id).icon;
                return (
                  <div key={cat.id} className="cat-bar-item">
                    <div className="cat-bar-top">
                      <div className="cat-bar-label">
                        <span className={`cat-avatar xs ${cat.tone}`}>
                          <CatIcon size={13} />
                        </span>
                        <strong>{cat.label}</strong>
                      </div>
                      <div className="cat-bar-numbers">
                        <strong>{formatMoney(cat.amount, currency)}</strong>
                        <span>
                          {cat.shareOfBills.toFixed(0)}% of bills ·{' '}
                          {cat.shareOfSalary.toFixed(1)}% of salary
                        </span>
                      </div>
                    </div>
                    <div className="cat-bar-track">
                      <div
                        className="cat-bar-fill"
                        style={{
                          width: `${Math.min(100, cat.shareOfBills)}%`,
                          backgroundColor: cat.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Interactive Monthly Savings Estimator Planner */}
          <div className="savings-planner-box">
            <div className="savings-planner-head">
              <div>
                <strong>Monthly Savings Goal Planner</strong>
                <span>Adjust target savings rate ({savingsTargetPercent}% of salary)</span>
              </div>
              <strong className="text-emerald">
                {formatMoney(targetSavingsAmount, currency)}/mo
              </strong>
            </div>
            <input
              type="range"
              min="5"
              max="50"
              step="5"
              value={savingsTargetPercent}
              onChange={(e) => onUpdateSavingsTarget(Number(e.target.value))}
              className="savings-slider"
              aria-label="Target monthly savings percentage"
            />
            <div className="savings-planner-foot">
              {remainingBalance >= targetSavingsAmount ? (
                <span>
                  After bills + {savingsTargetPercent}% savings, you still have{' '}
                  <strong>{formatMoney(discretionaryAfterSavingsGoal, currency)}</strong> for
                  flexible spending.
                </span>
              ) : (
                <span>
                  Current surplus covers{' '}
                  <strong>{formatMoney(Math.max(0, remainingBalance), currency)}</strong> toward
                  your {formatMoney(targetSavingsAmount, currency)} savings goal.
                </span>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function MetricTile({ icon: Icon, tone, label, value, sub, wide }) {
  return (
    <div className={`summary-tile card ${wide ? 'wide' : ''}`}>
      <div className={`kpi-icon ${tone}`}>
        <Icon size={18} />
      </div>
      <div className="summary-tile-body">
        <span className="kpi-label">{label}</span>
        <strong className="summary-tile-val">{value}</strong>
        <small className="summary-tile-sub">{sub}</small>
      </div>
    </div>
  );
}

function SalaryDonutChart({ slices, currency, hoveredSlice, onHover, totalLabel }) {
  const total = slices.reduce((s, item) => s + item.amount, 0);
  const radius = 70;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;
  const activeItem = slices.find((s) => s.id === hoveredSlice);

  return (
    <div className="salary-donut-svg-wrap">
      <svg width="196" height="196" viewBox="0 0 196 196">
        <circle
          cx="98"
          cy="98"
          r={radius}
          fill="none"
          stroke="var(--track-bg)"
          strokeWidth="22"
        />
        {total > 0 &&
          slices.map((slice) => {
            const frac = slice.amount / total;
            const segLength = Math.max(0, frac * circumference);
            const offset = cumulativeOffset;
            cumulativeOffset += segLength;
            const isHovered = hoveredSlice === slice.id;

            return (
              <circle
                key={slice.id}
                cx="98"
                cy="98"
                r={radius}
                fill="none"
                stroke={slice.color}
                strokeWidth={isHovered ? 26 : 22}
                strokeDasharray={`${segLength} ${Math.max(0, circumference - segLength)}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 98 98)"
                style={{ cursor: 'pointer', transition: 'stroke-width 0.18s ease' }}
                onMouseEnter={() => onHover(slice.id)}
                onMouseLeave={() => onHover(null)}
              />
            );
          })}
      </svg>
      <div className="salary-donut-center">
        {activeItem ? (
          <>
            <small>{activeItem.label}</small>
            <strong>{formatMoney(activeItem.amount, currency)}</strong>
          </>
        ) : (
          <>
            <small>Monthly Salary</small>
            <strong>{totalLabel}</strong>
          </>
        )}
      </div>
    </div>
  );
}
