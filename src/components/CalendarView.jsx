import React, { useState, useMemo, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Check,
  Plus,
  Pencil,
  Calendar as CalendarIcon,
  CalendarPlus,
} from 'lucide-react';
import {
  clampDate,
  formatDateISO,
  formatFullDate,
  formatMoney,
  formatMonthYear,
  getCalendarGrid,
  getOccurrencesForMonth,
} from '../utils/dateUtils';
import { getCategoryMeta } from '../data/defaultData';
import { DueBadge } from './DashboardView';

const WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function CalendarView({
  salary,
  payments,
  paidOccurrences,
  selectedMonth,
  onChangeMonth,
  today,
  onTogglePaid,
  onAddPaymentOnDay,
  onEditPayment,
  onExportIcs,
}) {
  const currency = salary?.currency || 'MYR';
  const todayISO = formatDateISO(today);
  const [selectedISO, setSelectedISO] = useState(todayISO);

  // Keep selected date inside the viewed month when user switches months
  useEffect(() => {
    const [y, m] = selectedISO.split('-').map(Number);
    if (y !== selectedMonth.getFullYear() || m - 1 !== selectedMonth.getMonth()) {
      const isCurr =
        selectedMonth.getFullYear() === today.getFullYear() &&
        selectedMonth.getMonth() === today.getMonth();
      setSelectedISO(
        isCurr
          ? todayISO
          : formatDateISO(new Date(selectedMonth.getFullYear(), selectedMonth.getMonth(), 1))
      );
    }
  }, [selectedMonth, today, todayISO]);

  const cells = useMemo(
    () => getCalendarGrid(selectedMonth.getFullYear(), selectedMonth.getMonth()),
    [selectedMonth]
  );

  // Build events map across prev, current, and next month so padding days also show accurate events
  const eventsByISO = useMemo(() => {
    const map = {};
    for (const offset of [-1, 0, 1]) {
      const d = new Date(
        selectedMonth.getFullYear(),
        selectedMonth.getMonth() + offset,
        1
      );
      const occs = getOccurrencesForMonth(
        payments,
        paidOccurrences,
        d.getFullYear(),
        d.getMonth(),
        today
      );
      for (const occ of occs) {
        if (!map[occ.dueDateISO]) {
          map[occ.dueDateISO] = { salary: null, payments: [] };
        }
        map[occ.dueDateISO].payments.push(occ);
      }

      const salDate = clampDate(d.getFullYear(), d.getMonth(), salary?.day || 25);
      const salISO = formatDateISO(salDate);
      if (!map[salISO]) {
        map[salISO] = { salary: null, payments: [] };
      }
      map[salISO].salary = {
        date: salDate,
        amount: Number(salary?.amount) || 0,
      };
    }
    return map;
  }, [payments, paidOccurrences, selectedMonth, salary, today]);

  const selectedCellEvents = eventsByISO[selectedISO] || { salary: null, payments: [] };
  const selectedDateObj = useMemo(() => {
    const [y, m, d] = selectedISO.split('-').map(Number);
    return new Date(y, m - 1, d);
  }, [selectedISO]);

  return (
    <div className="view-stack">
      {/* Legend & Month Controls */}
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
            <strong>{formatMonthYear(selectedMonth)}</strong>
            <span>Click any day to manage payments</span>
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
          <button
            type="button"
            className="today-jump-btn"
            onClick={() => {
              onChangeMonth(new Date(today.getFullYear(), today.getMonth(), 1));
              setSelectedISO(todayISO);
            }}
          >
            Today
          </button>
        </div>

        <div className="calendar-legend">
          <span className="cal-legend-item">
            <i className="cal-dot salary" /> Salary Date
          </span>
          <span className="cal-legend-item">
            <i className="cal-dot paid" /> Paid
          </span>
          <span className="cal-legend-item">
            <i className="cal-dot unpaid" /> Unpaid
          </span>
          <span className="cal-legend-item">
            <i className="cal-dot due-soon" /> Due Soon
          </span>
          <span className="cal-legend-item">
            <i className="cal-dot overdue" /> Overdue
          </span>
        </div>

        {onExportIcs && (
          <button
            type="button"
            className="secondary-sm-btn"
            title="Download .ics calendar file for Apple Calendar, Google Calendar, or Outlook"
            onClick={onExportIcs}
          >
            <CalendarPlus size={14} /> Sync Phone / Google Calendar (.ics)
          </button>
        )}
      </div>

      {/* Main Calendar + Day Inspector Layout */}
      <div className="calendar-layout">
        <section className="card calendar-board-card">
          <div className="calendar-weekdays">
            {WEEKDAYS_SHORT.map((w) => (
              <div key={w} className="calendar-weekday-cell">
                {w}
              </div>
            ))}
          </div>

          <div className="calendar-grid">
            {cells.map((cell) => {
              const ev = eventsByISO[cell.iso] || { salary: null, payments: [] };
              const isToday = cell.iso === todayISO;
              const isSelected = cell.iso === selectedISO;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedISO(cell.iso)}
                  className={[
                    'calendar-cell',
                    !cell.inCurrentMonth ? 'muted-month' : '',
                    isToday ? 'is-today' : '',
                    isSelected ? 'is-selected' : '',
                    ev.salary ? 'has-salary' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <div className="cal-cell-top">
                    <span className="cal-day-num">{cell.date.getDate()}</span>
                    {isToday && <span className="cal-today-tag">Today</span>}
                  </div>

                  <div className="cal-events-stack">
                    {ev.salary && (
                      <div className="cal-pill salary" title="Expected Salary">
                        <CircleDollarSign size={11} />
                        <span>Salary</span>
                      </div>
                    )}

                    {ev.payments.slice(0, ev.salary ? 2 : 3).map((occ) => {
                      const pillClass = occ.isPaid
                        ? 'paid'
                        : occ.status === 'overdue'
                        ? 'overdue'
                        : occ.status === 'due-today' || occ.status === 'due-soon'
                        ? 'due-soon'
                        : 'unpaid';
                      return (
                        <div
                          key={occ.occurrenceKey}
                          className={`cal-pill ${pillClass}`}
                          title={`${occ.name} — ${formatMoney(occ.amount, currency)}`}
                        >
                          <span className="cal-pill-text">{occ.name}</span>
                        </div>
                      );
                    })}

                    {ev.payments.length > (ev.salary ? 2 : 3) && (
                      <div className="cal-more-count">
                        +{ev.payments.length - (ev.salary ? 2 : 3)} more
                      </div>
                    )}
                  </div>

                  {/* Mobile compact dots */}
                  <div className="cal-mobile-dots">
                    {ev.salary && <i className="cal-dot salary" />}
                    {ev.payments.slice(0, 4).map((occ) => (
                      <i
                        key={occ.occurrenceKey}
                        className={`cal-dot ${
                          occ.isPaid
                            ? 'paid'
                            : occ.status === 'overdue'
                            ? 'overdue'
                            : occ.status === 'due-today' || occ.status === 'due-soon'
                            ? 'due-soon'
                            : 'unpaid'
                        }`}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Date Detail Inspector */}
        <aside className="card calendar-inspector-card">
          <div className="inspector-head">
            <div>
              <span className="section-eyebrow">
                {selectedDateObj.toLocaleDateString('en-MY', { weekday: 'long' }).toUpperCase()}
              </span>
              <h3>{formatFullDate(selectedDateObj)}</h3>
            </div>
            <button
              type="button"
              className="secondary-sm-btn"
              onClick={() => onAddPaymentOnDay(selectedDateObj)}
            >
              <Plus size={14} /> Add Bill
            </button>
          </div>

          {!selectedCellEvents.salary && selectedCellEvents.payments.length === 0 ? (
            <div className="empty-state-box compact">
              <div className="empty-badge">
                <CalendarIcon size={20} />
              </div>
              <strong>No events on this day</strong>
              <p>Neither salary nor recurring bills fall due on this date.</p>
              <button
                type="button"
                className="ghost-sm-btn"
                onClick={() => onAddPaymentOnDay(selectedDateObj)}
              >
                <Plus size={14} /> Schedule bill on the {selectedDateObj.getDate()}
              </button>
            </div>
          ) : (
            <div className="inspector-events-list">
              {selectedCellEvents.salary && (
                <div className="inspector-salary-box">
                  <div className="inspector-sal-icon">
                    <CircleDollarSign size={20} />
                  </div>
                  <div className="inspector-sal-copy">
                    <span>SALARY ARRIVAL DAY</span>
                    <strong>{formatMoney(selectedCellEvents.salary.amount, currency)}</strong>
                    <small>{salary.employer || 'Monthly Salary'}</small>
                  </div>
                </div>
              )}

              {selectedCellEvents.payments.map((occ) => {
                const cat = getCategoryMeta(occ.category);
                const CatIcon = cat.icon;
                return (
                  <div key={occ.occurrenceKey} className="inspector-payment-card">
                    <div className="inspector-pay-top">
                      <div className={`cat-avatar sm ${cat.tone}`}>
                        <CatIcon size={15} />
                      </div>
                      <div className="inspector-pay-title">
                        <strong>{occ.name}</strong>
                        <span>{occ.category}</span>
                      </div>
                      <button
                        type="button"
                        className="icon-action-btn"
                        aria-label={`Edit ${occ.name}`}
                        onClick={() => onEditPayment(occ.payment, occ.occurrenceKey)}
                      >
                        <Pencil size={14} />
                      </button>
                    </div>

                    <div className="inspector-pay-mid">
                      <strong>{formatMoney(occ.amount, currency)}</strong>
                      <DueBadge occ={occ} />
                    </div>

                    {occ.notes && <p className="inspector-pay-note">{occ.notes}</p>}

                    <button
                      type="button"
                      className={`inspector-toggle-btn ${occ.isPaid ? 'paid' : ''}`}
                      onClick={() => onTogglePaid(occ.occurrenceKey, occ)}
                    >
                      <Check size={14} />
                      {occ.isPaid ? 'Paid (Click to undo)' : occ.isVariable ? 'Pay Exact Amount' : 'Mark as Paid'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
