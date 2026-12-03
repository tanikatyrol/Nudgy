/**
 * Date, recurrence, currency, installment, variable-bill, and MYR payroll utilities.
 * Handles 28, 29, 30, and 31-day months cleanly and deterministically.
 */

export function getToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function normalizeYearMonth(year, monthIndex) {
  const d = new Date(year, monthIndex, 1);
  return { year: d.getFullYear(), monthIndex: d.getMonth() };
}

export function daysInMonth(year, monthIndex) {
  const norm = normalizeYearMonth(year, monthIndex);
  return new Date(norm.year, norm.monthIndex + 1, 0).getDate();
}

export function clampDate(year, monthIndex, day) {
  const norm = normalizeYearMonth(year, monthIndex);
  const maxDay = daysInMonth(norm.year, norm.monthIndex);
  const safeDay = Math.min(Math.max(1, Math.round(Number(day) || 1)), maxDay);
  return new Date(norm.year, norm.monthIndex, safeDay);
}

export function dayStart(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function daysBetween(fromDate, toDate) {
  const utcFrom = Date.UTC(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const utcTo = Date.UTC(toDate.getFullYear(), toDate.getMonth(), toDate.getDate());
  return Math.round((utcTo - utcFrom) / 86400000);
}

export function formatMonthKey(year, monthIndex) {
  const norm = normalizeYearMonth(year, monthIndex);
  return `${norm.year}-${String(norm.monthIndex + 1).padStart(2, '0')}`;
}

export function parseMonthKey(monthKey) {
  if (!monthKey || typeof monthKey !== 'string' || !monthKey.includes('-')) return null;
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return null;
  return { year: y, monthIndex: m - 1 };
}

export function formatDateISO(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function parseDateISO(isoStr) {
  if (!isoStr || typeof isoStr !== 'string') return getToday();
  const [y, m, d] = isoStr.split('-').map(Number);
  if (!y || !m || !d) return getToday();
  return new Date(y, m - 1, d);
}

export function ordinal(n) {
  const num = Number(n) || 1;
  const mod100 = num % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${num}th`;
  const suffix = { 1: 'st', 2: 'nd', 3: 'rd' }[num % 10] || 'th';
  return `${num}${suffix}`;
}

export function formatMoney(amount, currency = 'MYR') {
  const val = Number(amount) || 0;
  const absVal = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (currency === 'MYR') {
    return `${sign}RM ${absVal.toLocaleString('en-MY', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  try {
    return new Intl.NumberFormat('en-MY', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val);
  } catch {
    return `${sign}${currency} ${absVal.toFixed(2)}`;
  }
}

export function formatShortDate(date) {
  return date.toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatFullDate(date) {
  return date.toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatMonthYear(date) {
  return date.toLocaleDateString('en-MY', {
    month: 'long',
    year: 'numeric',
  });
}

export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/**
 * Malaysian Statutory Net Take-Home Pay Estimator (EPF + SOCSO + EIS + optional PCB)
 */
export function calculateMalaysiaNetSalary(grossAmount, epfPercent = 11, customPcb = 0) {
  const gross = Math.max(0, Number(grossAmount) || 0);
  const epfRate = Math.max(0, Math.min(30, Number(epfPercent) || 11));
  const epf = Math.round(gross * (epfRate / 100) * 100) / 100;
  // PERKESO & EIS statutory employee caps (RM 6,000 wage ceiling -> RM 29.75 SOCSO, RM 11.90 EIS)
  const cappedWage = Math.min(gross, 6000);
  const socso = gross > 0 ? Math.min(29.75, Math.round(cappedWage * 0.005 * 100) / 100) : 0;
  const eis = gross > 0 ? Math.min(11.9, Math.round(cappedWage * 0.002 * 100) / 100) : 0;
  const pcb = Math.max(0, Number(customPcb) || 0);
  const totalDeductions = Math.round((epf + socso + eis + pcb) * 100) / 100;
  const net = Math.max(0, Math.round((gross - totalDeductions) * 100) / 100);
  return {
    gross,
    epf,
    epfRate,
    socso,
    eis,
    pcb,
    totalDeductions,
    net,
  };
}

export function getExtraIncomesForMonth(extraIncomes = [], monthKey) {
  const items = (extraIncomes || []).filter((item) => item && item.monthKey === monthKey);
  const total = items.reduce((s, i) => s + (Number(i.amount) || 0), 0);
  return { items, total };
}

/**
 * Calculates the next salary date and countdown relative to `today`.
 * Respects 28/29/30/31 day month clamping.
 */
export function getNextSalaryInfo(salary, today = getToday()) {
  const payDay = Number(salary?.day) || 25;
  let nextDate = clampDate(today.getFullYear(), today.getMonth(), payDay);
  let prevDate = clampDate(today.getFullYear(), today.getMonth() - 1, payDay);

  if (dayStart(nextDate) < dayStart(today)) {
    prevDate = nextDate;
    nextDate = clampDate(today.getFullYear(), today.getMonth() + 1, payDay);
  }

  const daysUntil = daysBetween(today, nextDate);
  const totalCycleDays = Math.max(1, daysBetween(prevDate, nextDate));
  const elapsedDays = Math.max(0, totalCycleDays - daysUntil);
  const cycleProgress = Math.min(100, Math.max(0, Math.round((elapsedDays / totalCycleDays) * 100)));

  return {
    nextDate,
    prevDate,
    daysUntil,
    totalCycleDays,
    cycleProgress,
    expectedAmount: Number(salary?.amount) || 0,
  };
}

/**
 * Generates upcoming salary dates for the next N months to preview schedule across varying month lengths.
 */
export function getUpcomingSalarySchedule(salary, count = 6, today = getToday()) {
  const payDay = Number(salary?.day) || 25;
  const startOffset = clampDate(today.getFullYear(), today.getMonth(), payDay) < today ? 1 : 0;
  const dates = [];
  for (let i = 0; i < count; i++) {
    const d = clampDate(today.getFullYear(), today.getMonth() + startOffset + i, payDay);
    const maxDay = daysInMonth(d.getFullYear(), d.getMonth());
    dates.push({
      date: d,
      monthKey: formatMonthKey(d.getFullYear(), d.getMonth()),
      daysUntil: daysBetween(today, d),
      clampedFromShortMonth: payDay > maxDay,
      configuredDay: payDay,
    });
  }
  return dates;
}

/**
 * Computes installment progress for a monthly installment bill in a given (year, monthIndex).
 * Returns null if not an installment plan, or `{ active: false }` if outside the installment window.
 */
export function getInstallmentStatusForMonth(payment, year, monthIndex, today = getToday()) {
  if (!payment?.isInstallment) return null;
  const total = Math.max(1, Math.round(Number(payment.installmentTotal) || 1));
  const anchorParsed =
    parseMonthKey(payment.installmentAnchorMonth) || {
      year: today.getFullYear(),
      monthIndex: today.getMonth(),
    };
  const anchorCurrent = Math.max(1, Math.round(Number(payment.installmentCurrent) || 1));
  const monthsOffset = (year - anchorParsed.year) * 12 + (monthIndex - anchorParsed.monthIndex);
  const current = anchorCurrent + monthsOffset;

  if (current < 1 || current > total) {
    return { active: false, current, total };
  }

  return {
    active: true,
    current,
    total,
    remainingAfterThis: Math.max(0, total - current),
    percent: Math.min(100, Math.round((current / total) * 100)),
  };
}

/**
 * Generates all recurring payment occurrences for a specific (year, monthIndex).
 * Supports monthly, weekly, and yearly frequencies, month-end clamping, variable bills, and finite installments.
 */
export function getOccurrencesForMonth(payments, paidMap = {}, year, monthIndex, today = getToday()) {
  const norm = normalizeYearMonth(year, monthIndex);
  const monthKey = formatMonthKey(norm.year, norm.monthIndex);
  const maxDays = daysInMonth(norm.year, norm.monthIndex);
  const occurrences = [];

  for (const payment of payments || []) {
    const freq = payment.frequency || 'monthly';

    if (freq === 'weekly') {
      const targetWeekday = Number(payment.weekday ?? 5); // default Friday
      for (let d = 1; d <= maxDays; d++) {
        const candidate = new Date(norm.year, norm.monthIndex, d);
        if (candidate.getDay() === targetWeekday) {
          const iso = formatDateISO(candidate);
          const occurrenceKey = `${payment.id}::${iso}`;
          const paidEntry = paidMap[occurrenceKey];
          const daysDiff = daysBetween(today, candidate);
          occurrences.push(
            buildOccurrence(payment, candidate, occurrenceKey, paidEntry, daysDiff, false, null)
          );
        }
      }
    } else if (freq === 'yearly') {
      const targetMonth = Number(payment.dueMonth || 1) - 1;
      if (targetMonth === norm.monthIndex) {
        const dueDay = Number(payment.dueDay || payment.day || 1);
        const dueDate = clampDate(norm.year, norm.monthIndex, dueDay);
        const occurrenceKey = `${payment.id}::${norm.year}`;
        const paidEntry = paidMap[occurrenceKey];
        const daysDiff = daysBetween(today, dueDate);
        occurrences.push(
          buildOccurrence(
            payment,
            dueDate,
            occurrenceKey,
            paidEntry,
            daysDiff,
            dueDay > maxDays,
            null
          )
        );
      }
    } else {
      // Monthly (default) — check installment window if configured
      const instStatus = getInstallmentStatusForMonth(payment, norm.year, norm.monthIndex, today);
      if (instStatus && !instStatus.active) {
        continue;
      }

      const dueDay = Number(payment.dueDay || payment.day || 1);
      const dueDate = clampDate(norm.year, norm.monthIndex, dueDay);
      const occurrenceKey = `${payment.id}::${monthKey}`;
      const paidEntry = paidMap[occurrenceKey];
      const daysDiff = daysBetween(today, dueDate);
      occurrences.push(
        buildOccurrence(
          payment,
          dueDate,
          occurrenceKey,
          paidEntry,
          daysDiff,
          dueDay > maxDays,
          instStatus
        )
      );
    }
  }

  return occurrences.sort((a, b) => {
    const diff = a.dueDate.getTime() - b.dueDate.getTime();
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name);
  });
}

function buildOccurrence(
  payment,
  dueDate,
  occurrenceKey,
  paidEntry,
  daysDiff,
  isClamped,
  installmentInfo
) {
  const isPaid = Boolean(paidEntry);
  const budgetAmount = Number(payment.amount) || 0;
  const hasCustomActual =
    isPaid &&
    paidEntry &&
    typeof paidEntry === 'object' &&
    paidEntry.actualAmount !== undefined &&
    paidEntry.actualAmount !== null &&
    paidEntry.actualAmount !== '';
  const actualAmount = hasCustomActual ? Math.max(0, Number(paidEntry.actualAmount) || 0) : null;
  const effectiveAmount = actualAmount !== null ? actualAmount : budgetAmount;
  const variance = actualAmount !== null ? actualAmount - budgetAmount : 0;

  let status = 'upcoming';
  if (isPaid) {
    status = 'paid';
  } else if (daysDiff < 0) {
    status = 'overdue';
  } else if (daysDiff === 0) {
    status = 'due-today';
  } else if (daysDiff <= 3) {
    status = 'due-soon';
  }

  return {
    occurrenceKey,
    paymentId: payment.id,
    name: payment.name,
    amount: effectiveAmount,
    budgetAmount,
    actualAmount,
    variance,
    isVariable: Boolean(payment.isVariable),
    installmentInfo: installmentInfo || null,
    paidNote: (paidEntry && typeof paidEntry === 'object' && paidEntry.paidNote) || '',
    paidAt: (paidEntry && typeof paidEntry === 'object' && paidEntry.paidAt) || null,
    category: payment.category || 'Other',
    frequency: payment.frequency || 'monthly',
    notes: payment.notes || '',
    dueDay: Number(payment.dueDay || payment.day || dueDate.getDate()),
    dueMonth: payment.dueMonth,
    weekday: payment.weekday,
    dueDate,
    dueDateISO: formatDateISO(dueDate),
    isPaid,
    daysDiff,
    isClamped,
    status,
    payment,
  };
}

/**
 * Calculates unpaid payment occurrences due before the next salary date
 */
export function getBillsBeforePayday(payments, paidMap, nextSalaryDate, today = getToday()) {
  const currentMonthOccurrences = getOccurrencesForMonth(
    payments,
    paidMap,
    today.getFullYear(),
    today.getMonth(),
    today
  );
  const nextMonthOccurrences = getOccurrencesForMonth(
    payments,
    paidMap,
    today.getFullYear(),
    today.getMonth() + 1,
    today
  );

  const seen = new Set();
  const combined = [];
  for (const occ of [...currentMonthOccurrences, ...nextMonthOccurrences]) {
    if (!seen.has(occ.occurrenceKey)) {
      seen.add(occ.occurrenceKey);
      combined.push(occ);
    }
  }

  const upcomingBeforePayday = combined.filter((occ) => {
    if (occ.isPaid) return false;
    if (daysBetween(today, nextSalaryDate) === 0) {
      return daysBetween(today, occ.dueDate) === 0;
    }
    return occ.dueDate >= today && occ.dueDate < nextSalaryDate;
  });

  const overdueUnpaid = currentMonthOccurrences.filter(
    (occ) => !occ.isPaid && occ.dueDate < today
  );

  const relevantBills = [...overdueUnpaid, ...upcomingBeforePayday];
  const totalBeforePayday = relevantBills.reduce((sum, b) => sum + b.amount, 0);

  return {
    bills: relevantBills,
    upcomingBeforePayday,
    overdueUnpaid,
    totalAmount: totalBeforePayday,
  };
}

/**
 * Computes active reminders and alerts based on user's reminder rules
 */
export function getActiveReminders(payments, paidMap, salary, reminderPrefs = {}, today = getToday()) {
  const prefs = {
    threeDaysBefore: true,
    oneDayBefore: true,
    onDueDate: true,
    onPayday: true,
    showOverdue: true,
    ...reminderPrefs,
  };

  const currOccurrences = getOccurrencesForMonth(
    payments,
    paidMap,
    today.getFullYear(),
    today.getMonth(),
    today
  );
  const nextOccurrences = getOccurrencesForMonth(
    payments,
    paidMap,
    today.getFullYear(),
    today.getMonth() + 1,
    today
  );

  const seen = new Set();
  const all = [];
  for (const occ of [...currOccurrences, ...nextOccurrences]) {
    if (!seen.has(occ.occurrenceKey)) {
      seen.add(occ.occurrenceKey);
      all.push(occ);
    }
  }

  const alerts = [];
  const headsUp = [];

  const salaryInfo = getNextSalaryInfo(salary, today);
  const currentMonthSalaryKey = formatMonthKey(today.getFullYear(), today.getMonth());
  const salaryReceivedThisMonth = (salary?.history || []).some(
    (entry) => entry.monthKey === currentMonthSalaryKey
  );

  if (prefs.onPayday && !salaryReceivedThisMonth) {
    if (salaryInfo.daysUntil === 0) {
      alerts.push({
        id: `salary::${formatDateISO(salaryInfo.nextDate)}`,
        type: 'salary',
        severity: 'emerald',
        badge: 'PAYDAY TODAY',
        title: 'Your salary is expected today!',
        message: `Expected salary of ${formatMoney(salaryInfo.expectedAmount, salary?.currency)} arrives today (${formatShortDate(salaryInfo.nextDate)}).`,
        dueDate: salaryInfo.nextDate,
        amount: salaryInfo.expectedAmount,
        daysDiff: 0,
      });
    } else if (salaryInfo.daysUntil <= 3) {
      alerts.push({
        id: `salary-soon::${formatDateISO(salaryInfo.nextDate)}`,
        type: 'salary',
        severity: 'emerald',
        badge: `PAYDAY IN ${salaryInfo.daysUntil}D`,
        title: `Salary arrives in ${salaryInfo.daysUntil} ${salaryInfo.daysUntil === 1 ? 'day' : 'days'}`,
        message: `${formatMoney(salaryInfo.expectedAmount, salary?.currency)} expected on ${formatFullDate(salaryInfo.nextDate)}.`,
        dueDate: salaryInfo.nextDate,
        amount: salaryInfo.expectedAmount,
        daysDiff: salaryInfo.daysUntil,
      });
    }
  }

  for (const occ of all) {
    if (occ.isPaid) continue;

    if (occ.daysDiff < 0 && prefs.showOverdue) {
      const daysLate = Math.abs(occ.daysDiff);
      alerts.push({
        id: `overdue::${occ.occurrenceKey}`,
        type: 'overdue',
        severity: 'danger',
        badge: `${daysLate} ${daysLate === 1 ? 'DAY' : 'DAYS'} OVERDUE`,
        title: `${occ.name} is overdue`,
        message: `${formatMoney(occ.amount, salary?.currency)} was due on ${formatShortDate(occ.dueDate)}.`,
        occurrence: occ,
        dueDate: occ.dueDate,
        amount: occ.amount,
        daysDiff: occ.daysDiff,
      });
    } else if (occ.daysDiff === 0 && prefs.onDueDate) {
      alerts.push({
        id: `today::${occ.occurrenceKey}`,
        type: 'due-today',
        severity: 'warning',
        badge: 'DUE TODAY',
        title: `${occ.name} is due today`,
        message: `Pay ${formatMoney(occ.amount, salary?.currency)} today to stay on track.`,
        occurrence: occ,
        dueDate: occ.dueDate,
        amount: occ.amount,
        daysDiff: 0,
      });
    } else if (occ.daysDiff === 1 && prefs.oneDayBefore) {
      alerts.push({
        id: `1day::${occ.occurrenceKey}`,
        type: '1-day',
        severity: 'warning',
        badge: '1 DAY REMINDER',
        title: `${occ.name} is due tomorrow`,
        message: `${formatMoney(occ.amount, salary?.currency)} due tomorrow (${formatShortDate(occ.dueDate)}).`,
        occurrence: occ,
        dueDate: occ.dueDate,
        amount: occ.amount,
        daysDiff: 1,
      });
    } else if (occ.daysDiff === 3 && prefs.threeDaysBefore) {
      alerts.push({
        id: `3day::${occ.occurrenceKey}`,
        type: '3-day',
        severity: 'info',
        badge: '3 DAYS REMINDER',
        title: `${occ.name} is due in 3 days`,
        message: `${formatMoney(occ.amount, salary?.currency)} due on ${formatShortDate(occ.dueDate)}.`,
        occurrence: occ,
        dueDate: occ.dueDate,
        amount: occ.amount,
        daysDiff: 3,
      });
    } else if (occ.daysDiff > 0 && occ.daysDiff <= 7) {
      headsUp.push(occ);
    }
  }

  const priority = { overdue: 0, 'due-today': 1, '1-day': 2, '3-day': 3, salary: 4 };
  alerts.sort((a, b) => {
    const pDiff = (priority[a.type] ?? 9) - (priority[b.type] ?? 9);
    if (pDiff !== 0) return pDiff;
    return a.daysDiff - b.daysDiff;
  });

  return { alerts, headsUp };
}

export function getCalendarGrid(year, monthIndex) {
  const norm = normalizeYearMonth(year, monthIndex);
  const firstOfMonth = new Date(norm.year, norm.monthIndex, 1);
  const totalDays = daysInMonth(norm.year, norm.monthIndex);
  const startOffset = (firstOfMonth.getDay() + 6) % 7;

  const cells = [];

  const prevMonthDays = daysInMonth(norm.year, norm.monthIndex - 1);
  for (let i = startOffset - 1; i >= 0; i--) {
    const d = new Date(norm.year, norm.monthIndex - 1, prevMonthDays - i);
    cells.push({ date: d, iso: formatDateISO(d), inCurrentMonth: false });
  }

  for (let day = 1; day <= totalDays; day++) {
    const d = new Date(norm.year, norm.monthIndex, day);
    cells.push({ date: d, iso: formatDateISO(d), inCurrentMonth: true });
  }

  const targetLength = cells.length <= 35 ? 35 : 42;
  let nextDay = 1;
  while (cells.length < targetLength) {
    const d = new Date(norm.year, norm.monthIndex + 1, nextDay++);
    cells.push({ date: d, iso: formatDateISO(d), inCurrentMonth: false });
  }

  return cells;
}

export function describeFrequency(payment) {
  const freq = payment.frequency || 'monthly';
  if (freq === 'weekly') {
    const dayName = WEEKDAY_NAMES[Number(payment.weekday ?? 5)] || 'Friday';
    return `Every ${dayName}`;
  }
  if (freq === 'yearly') {
    const monthName = MONTH_NAMES[(Number(payment.dueMonth || 1) - 1 + 12) % 12] || 'January';
    return `${ordinal(payment.dueDay || payment.day || 1)} ${monthName} yearly`;
  }
  return `${ordinal(payment.dueDay || payment.day || 1)} of every month`;
}
