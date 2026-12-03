import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  ChevronLeft,
  ChevronRight,
  Check,
  Pencil,
  Trash2,
  CalendarRange,
  Sparkles,
  FileText,
  Repeat,
  ArrowRight,
} from 'lucide-react';
import { CATEGORIES, getCategoryMeta } from '../data/defaultData';
import {
  describeFrequency,
  formatMoney,
  formatMonthKey,
  formatMonthYear,
  formatShortDate,
  getOccurrencesForMonth,
} from '../utils/dateUtils';
import { DueBadge } from './DashboardView';

export default function PaymentsView({
  payments,
  paidOccurrences,
  selectedMonth,
  onChangeMonth,
  today,
  currency,
  onAddPayment,
  onEditPayment,
  onDeletePayment,
  onTogglePaid,
  onOpenMarkPaidModal,
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const selectedMonthKey = formatMonthKey(
    selectedMonth.getFullYear(),
    selectedMonth.getMonth()
  );
  const currentMonthKey = formatMonthKey(today.getFullYear(), today.getMonth());
  const isCurrentMonth = selectedMonthKey === currentMonthKey;

  const monthOccurrences = useMemo(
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

  // Auto-generated next month schedule
  const nextMonthDate = useMemo(
    () => new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() + 1, 1),
    [selectedMonth]
  );
  const nextMonthOccurrences = useMemo(
    () =>
      getOccurrencesForMonth(
        payments,
        paidOccurrences,
        nextMonthDate.getFullYear(),
        nextMonthDate.getMonth(),
        today
      ),
    [payments, paidOccurrences, nextMonthDate, today]
  );

  const filtered = useMemo(() => {
    return monthOccurrences.filter((occ) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchName = occ.name.toLowerCase().includes(q);
        const matchCat = occ.category.toLowerCase().includes(q);
        const matchNotes = (occ.notes || '').toLowerCase().includes(q);
        if (!matchName && !matchCat && !matchNotes) return false;
      }
      if (categoryFilter !== 'all' && occ.category !== categoryFilter) {
        return false;
      }
      if (statusFilter === 'paid' && !occ.isPaid) return false;
      if (statusFilter === 'unpaid' && occ.isPaid) return false;
      if (statusFilter === 'overdue' && occ.status !== 'overdue') return false;
      return true;
    });
  }, [monthOccurrences, search, categoryFilter, statusFilter]);

  const totalAmount = monthOccurrences.reduce((s, o) => s + o.amount, 0);
  const paidAmount = monthOccurrences
    .filter((o) => o.isPaid)
    .reduce((s, o) => s + o.amount, 0);
  const unpaidAmount = totalAmount - paidAmount;
  const nextMonthTotal = nextMonthOccurrences.reduce((s, o) => s + o.amount, 0);

  return (
    <div className="view-stack">
      {/* Month Summary Bar */}
      <div className="payments-summary-strip">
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
            <strong>{formatMonthYear(selectedMonth)}</strong>
            <span>{monthOccurrences.length} scheduled payments</span>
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
          {!isCurrentMonth && (
            <button
              type="button"
              className="today-jump-btn"
              onClick={() =>
                onChangeMonth(new Date(today.getFullYear(), today.getMonth(), 1))
              }
            >
              Current Month
            </button>
          )}
        </div>

        <div className="mini-stat-pills">
          <div className="mini-stat-pill">
            <span>Total Scheduled</span>
            <strong>{formatMoney(totalAmount, currency)}</strong>
          </div>
          <div className="mini-stat-pill emerald">
            <span>Paid</span>
            <strong>{formatMoney(paidAmount, currency)}</strong>
          </div>
          <div className="mini-stat-pill amber">
            <span>Unpaid</span>
            <strong>{formatMoney(unpaidAmount, currency)}</strong>
          </div>
        </div>

        <button type="button" className="primary-btn" onClick={onAddPayment}>
          <Plus size={17} /> Add Payment
        </button>
      </div>

      {/* Filter & Search Toolbar */}
      <section className="card">
        <div className="filters-toolbar">
          <div className="search-input-wrap">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search bills, categories, or notes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="segmented-tabs" role="tablist" aria-label="Filter by status">
            {[
              { id: 'all', label: `All (${monthOccurrences.length})` },
              {
                id: 'unpaid',
                label: `Unpaid (${monthOccurrences.filter((o) => !o.isPaid).length})`,
              },
              {
                id: 'paid',
                label: `Paid (${monthOccurrences.filter((o) => o.isPaid).length})`,
              },
              {
                id: 'overdue',
                label: `Overdue (${
                  monthOccurrences.filter((o) => o.status === 'overdue').length
                })`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`seg-tab ${statusFilter === tab.id ? 'active' : ''}`}
                onClick={() => setStatusFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            className="filter-select"
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        {/* Payments Table / List */}
        {filtered.length === 0 ? (
          <div className="empty-state-box">
            <div className="empty-badge">
              <Sparkles size={22} />
            </div>
            <strong>No matching payments found</strong>
            <p>
              {payments.length === 0
                ? 'Start building your recurring bill checklist by adding your first payment.'
                : 'Try adjusting your search or filter selection.'}
            </p>
            {payments.length === 0 && (
              <button type="button" className="primary-btn" onClick={onAddPayment}>
                <Plus size={16} /> Add First Payment
              </button>
            )}
          </div>
        ) : (
          <div className="detailed-payments-list">
            {filtered.map((occ) => {
              const cat = getCategoryMeta(occ.category);
              const CatIcon = cat.icon;
              const isConfirmingDelete = confirmDeleteId === occ.paymentId;

              return (
                <div
                  key={occ.occurrenceKey}
                  className={`detailed-payment-item ${occ.isPaid ? 'is-paid' : ''} ${
                    occ.status === 'overdue' ? 'is-overdue' : ''
                  }`}
                >
                  <button
                    type="button"
                    className={`status-toggle-btn ${occ.isPaid ? 'checked' : ''}`}
                    onClick={() => onTogglePaid(occ.occurrenceKey, occ)}
                    title={occ.isPaid ? 'Mark as unpaid' : 'Mark as paid'}
                    aria-label={`${occ.isPaid ? 'Mark unpaid' : 'Mark paid'}: ${occ.name}`}
                  >
                    <Check size={15} />
                  </button>

                  <div className={`cat-avatar ${cat.tone}`}>
                    <CatIcon size={18} />
                  </div>

                  <div className="detailed-payment-main">
                    <div className="detailed-title-row">
                      <strong className="detailed-name">{occ.name}</strong>
                      <span className={`cat-tag ${cat.tone}`}>{occ.category}</span>
                      <span className="freq-badge">
                        <Repeat size={11} /> {occ.frequency}
                      </span>
                      {occ.isVariable && (
                        <span className="meta-chip variable">~ Variable</span>
                      )}
                      {occ.installmentInfo && (
                        <span className="meta-chip installment">
                          {occ.installmentInfo.current}/{occ.installmentInfo.total} paid ·{' '}
                          {occ.installmentInfo.remainingAfterThis} left
                        </span>
                      )}
                    </div>

                    <div className="detailed-sub-row">
                      <span>
                        Due <strong>{formatShortDate(occ.dueDate)}</strong> (
                        {describeFrequency(occ.payment)})
                      </span>
                      {occ.isClamped && (
                        <span className="clamped-hint">
                          Adjusted for {selectedMonth.toLocaleDateString('en-MY', { month: 'short' })} length
                        </span>
                      )}
                      {(occ.paidNote || occ.notes) && (
                        <span className="note-snippet">
                          <FileText size={11} /> {occ.paidNote || occ.notes}
                        </span>
                      )}
                    </div>

                    {occ.installmentInfo && (
                      <div className="inst-inline-track" title={`${occ.installmentInfo.percent}% of loan completed`}>
                        <div
                          className="inst-inline-fill"
                          style={{ width: `${occ.installmentInfo.percent}%` }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="detailed-payment-amount">
                    <strong>
                      {occ.isVariable && !occ.isPaid ? '~ ' : ''}
                      {formatMoney(occ.amount, currency)}
                    </strong>
                    {occ.isPaid &&
                      occ.actualAmount !== null &&
                      Math.abs(occ.actualAmount - occ.budgetAmount) >= 0.01 && (
                        <small className="budget-variance-sub">
                          Budget {formatMoney(occ.budgetAmount, currency)}
                        </small>
                      )}
                    <DueBadge occ={occ} />
                  </div>

                  <div className="detailed-payment-actions">
                    {isConfirmingDelete ? (
                      <div className="inline-delete-confirm">
                        <span>Delete?</span>
                        <button
                          type="button"
                          className="confirm-del-yes"
                          onClick={() => {
                            onDeletePayment(occ.paymentId);
                            setConfirmDeleteId(null);
                          }}
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          className="confirm-del-no"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          className={`status-word-btn ${occ.isPaid ? 'paid' : ''}`}
                          onClick={() =>
                            occ.isPaid && onOpenMarkPaidModal
                              ? onOpenMarkPaidModal(occ)
                              : onTogglePaid(occ.occurrenceKey, occ)
                          }
                          title={
                            occ.isPaid
                              ? 'Click to adjust paid amount or mark unpaid'
                              : occ.isVariable
                              ? 'Enter exact paid amount'
                              : 'Mark as paid'
                          }
                        >
                          {occ.isPaid
                            ? 'Paid'
                            : occ.isVariable
                            ? 'Pay Exact'
                            : 'Mark Paid'}
                        </button>
                        <button
                          type="button"
                          className="icon-action-btn"
                          title="Edit payment"
                          aria-label={`Edit ${occ.name}`}
                          onClick={() => onEditPayment(occ.payment, occ.occurrenceKey)}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-action-btn danger"
                          title="Delete payment"
                          aria-label={`Delete ${occ.name}`}
                          onClick={() => setConfirmDeleteId(occ.paymentId)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Auto-Generated Next Month Schedule Preview */}
      <section className="card next-schedule-card">
        <div className="card-head">
          <div className="card-title-group">
            <span className="section-eyebrow">AUTO-GENERATED SCHEDULE</span>
            <h3>
              <CalendarRange size={18} className="inline-title-icon" /> Next Month Preview:{' '}
              {formatMonthYear(nextMonthDate)}
            </h3>
          </div>
          <button
            type="button"
            className="secondary-sm-btn"
            onClick={() => onChangeMonth(nextMonthDate)}
          >
            Open {nextMonthDate.toLocaleDateString('en-MY', { month: 'short', year: 'numeric' })}{' '}
            <ArrowRight size={14} />
          </button>
        </div>

        <p className="card-helper-text">
          Recurring monthly, weekly, and yearly bills automatically project into{' '}
          <strong>{formatMonthYear(nextMonthDate)}</strong> ({nextMonthOccurrences.length}{' '}
          scheduled payments totaling <strong>{formatMoney(nextMonthTotal, currency)}</strong>),
          automatically adjusting for 28, 29, 30, and 31-day months.
        </p>

        <div className="next-month-chips">
          {nextMonthOccurrences.slice(0, 8).map((occ) => (
            <div className="next-schedule-chip" key={occ.occurrenceKey}>
              <span className="chip-date">{formatShortDate(occ.dueDate)}</span>
              <strong className="chip-name">{occ.name}</strong>
              <span className="chip-amt">{formatMoney(occ.amount, currency)}</span>
            </div>
          ))}
          {nextMonthOccurrences.length > 8 && (
            <button
              type="button"
              className="next-schedule-more"
              onClick={() => onChangeMonth(nextMonthDate)}
            >
              +{nextMonthOccurrences.length - 8} more in{' '}
              {nextMonthDate.toLocaleDateString('en-MY', { month: 'short' })}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
