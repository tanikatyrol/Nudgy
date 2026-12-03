import {
  clampDate,
  formatDateISO,
  formatMoney,
  getOccurrencesForMonth,
  getToday,
} from './dateUtils';

function toIcsDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function escapeIcsText(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/**
 * Generates an RFC-5545 .ics calendar file covering the next `monthsAhead` months
 * with native lock-screen VALARM reminders (3 days before, 1 day before, and 9 AM on due date).
 */
export function generateNudgyIcs({
  salary,
  payments,
  paidOccurrences = {},
  monthsAhead = 6,
  today = getToday(),
}) {
  const currency = salary?.currency || 'MYR';
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Nudgy//Salary and Bill Reminders//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Nudgy Bills & Payday',
  ];

  for (let offset = 0; offset < monthsAhead; offset++) {
    const targetMonth = new Date(today.getFullYear(), today.getMonth() + offset, 1);
    const y = targetMonth.getFullYear();
    const m = targetMonth.getMonth();

    // 1. Payday event
    const payDate = clampDate(y, m, salary?.day || 25);
    if (payDate >= today) {
      const dtStart = toIcsDate(payDate);
      const dtEnd = toIcsDate(addDays(payDate, 1));
      const amtStr = formatMoney(salary?.amount || 0, currency);
      lines.push(
        'BEGIN:VEVENT',
        `UID:nudgy-payday-${formatDateISO(payDate)}@nudgy.app`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART;VALUE=DATE:${dtStart}`,
        `DTEND;VALUE=DATE:${dtEnd}`,
        `SUMMARY:${escapeIcsText(`Payday: ${salary?.employer || 'Monthly Salary'} (${amtStr})`)}`,
        `DESCRIPTION:${escapeIcsText(`Expected monthly salary of ${amtStr} via Nudgy.`)}`,
        'BEGIN:VALARM',
        'TRIGGER:PT9H',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeIcsText(`Payday today! Expected ${amtStr}`)}`,
        'END:VALARM',
        'END:VEVENT'
      );
    }

    // 2. Scheduled payment occurrences for this month
    const occs = getOccurrencesForMonth(payments, paidOccurrences, y, m, today);
    for (const occ of occs) {
      if (occ.isPaid || occ.dueDate < today) continue;
      const dtStart = toIcsDate(occ.dueDate);
      const dtEnd = toIcsDate(addDays(occ.dueDate, 1));
      const amtStr = formatMoney(occ.amount, currency);
      const instLabel = occ.installmentInfo
        ? ` [Installment ${occ.installmentInfo.current}/${occ.installmentInfo.total}]`
        : '';
      const summary = `Bill Due: ${occ.name} (${amtStr})${instLabel}`;
      const desc = [
        `Category: ${occ.category}`,
        `Amount: ${amtStr}${occ.isVariable ? ' (Variable / estimated)' : ''}`,
        occ.notes ? `Notes: ${occ.notes}` : '',
        'Managed with Nudgy',
      ]
        .filter(Boolean)
        .join('\n');

      lines.push(
        'BEGIN:VEVENT',
        `UID:nudgy-bill-${occ.occurrenceKey.replace(/[^a-zA-Z0-9_-]/g, '-')}@nudgy.app`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART;VALUE=DATE:${dtStart}`,
        `DTEND;VALUE=DATE:${dtEnd}`,
        `SUMMARY:${escapeIcsText(summary)}`,
        `DESCRIPTION:${escapeIcsText(desc)}`,
        // 3 days before at 9:00 AM
        'BEGIN:VALARM',
        'TRIGGER:-P2DT15H',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeIcsText(`3 days left: ${occ.name} (${amtStr}) due soon`)}`,
        'END:VALARM',
        // 1 day before at 9:00 AM
        'BEGIN:VALARM',
        'TRIGGER:-PT15H',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeIcsText(`Tomorrow: ${occ.name} (${amtStr}) is due`)}`,
        'END:VALARM',
        // Morning of due date at 9:00 AM
        'BEGIN:VALARM',
        'TRIGGER:PT9H',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeIcsText(`Due today: ${occ.name} (${amtStr})`)}`,
        'END:VALARM',
        'END:VEVENT'
      );
    }
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadNudgyIcs(params) {
  const content = generateNudgyIcs(params);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'nudgy-bills-and-payday.ics';
  a.click();
  URL.revokeObjectURL(url);
}

export function buildGoogleCalendarUrl({ title, dueDate, details }) {
  const start = toIcsDate(dueDate);
  const end = toIcsDate(addDays(dueDate, 1));
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${start}/${end}`,
    details: details || 'Scheduled via Nudgy',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
