import React from 'react';
import {
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Send,
  CalendarClock,
  CalendarPlus,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react';
import { formatMoney, formatShortDate } from '../utils/dateUtils';
import { getCategoryMeta } from '../data/defaultData';
import { buildGoogleCalendarUrl } from '../utils/icsUtils';

export default function RemindersView({
  reminders,
  reminderPrefs,
  onUpdateReminderPrefs,
  notificationPermission,
  onEnableNotifications,
  onSendTestNotification,
  onExportIcs,
  onTogglePaid,
  onConfirmSalaryReceived,
  currency,
}) {
  const { alerts, headsUp } = reminders;
  const overdueAlerts = alerts.filter((a) => a.type === 'overdue');
  const milestoneAlerts = alerts.filter((a) => a.type !== 'overdue');

  const toggleRule = (key) => {
    onUpdateReminderPrefs({
      ...reminderPrefs,
      [key]: !reminderPrefs[key],
    });
  };

  return (
    <div className="view-stack">
      <div className="dashboard-split">
        {/* Left: Active Alerts & Overdue Payments */}
        <div className="view-stack">
          {/* Overdue Priority Card */}
          <section className="card">
            <div className="card-head">
              <div className="card-title-group">
                <span className="section-eyebrow">URGENT ATTENTION</span>
                <h3>
                  <ShieldAlert size={18} className="inline-title-icon text-danger" /> Overdue
                  Payments
                  {overdueAlerts.length > 0 && (
                    <span className="count-pill danger">{overdueAlerts.length}</span>
                  )}
                </h3>
              </div>
            </div>

            {overdueAlerts.length === 0 ? (
              <div className="all-clear-banner">
                <CheckCircle2 size={19} />
                <div>
                  <strong>Zero overdue payments!</strong>
                  <span>Every past due bill for this month has been settled.</span>
                </div>
              </div>
            ) : (
              <div className="reminder-items-stack">
                {overdueAlerts.map((alert) => (
                  <ReminderCard
                    key={alert.id}
                    alert={alert}
                    currency={currency}
                    onTogglePaid={onTogglePaid}
                    onConfirmSalaryReceived={onConfirmSalaryReceived}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Scheduled Milestone Reminders (Due Today, 1 Day Before, 3 Days Before, Salary) */}
          <section className="card">
            <div className="card-head">
              <div className="card-title-group">
                <span className="section-eyebrow">ACTIVE REMINDERS</span>
                <h3>
                  <BellRing size={18} className="inline-title-icon" /> Due Today, 1-Day, 3-Day
                  &amp; Salary Alerts
                </h3>
              </div>
            </div>

            {milestoneAlerts.length === 0 ? (
              <div className="empty-state-box compact">
                <div className="empty-badge">
                  <Sparkles size={20} />
                </div>
                <strong>No milestone reminders right now</strong>
                <p>
                  We automatically alert you 3 days before, 1 day before, on the due date,
                  and when your salary arrives.
                </p>
              </div>
            ) : (
              <div className="reminder-items-stack">
                {milestoneAlerts.map((alert) => (
                  <ReminderCard
                    key={alert.id}
                    alert={alert}
                    currency={currency}
                    onTogglePaid={onTogglePaid}
                    onConfirmSalaryReceived={onConfirmSalaryReceived}
                  />
                ))}
              </div>
            )}

            {headsUp.length > 0 && (
              <div className="heads-up-subsection">
                <h4>
                  <CalendarClock size={15} /> Also Approaching (Next 7 Days)
                </h4>
                <div className="heads-up-list">
                  {headsUp.map((occ) => {
                    const cat = getCategoryMeta(occ.category);
                    const CatIcon = cat.icon;
                    return (
                      <div key={occ.occurrenceKey} className="heads-up-row">
                        <div className={`cat-avatar xs ${cat.tone}`}>
                          <CatIcon size={14} />
                        </div>
                        <div className="heads-up-info">
                          <strong>{occ.name}</strong>
                          <span>
                            Due {formatShortDate(occ.dueDate)} (in {occ.daysDiff} days)
                          </span>
                        </div>
                        <strong>{formatMoney(occ.amount, currency)}</strong>
                        <button
                          type="button"
                          className="status-word-btn"
                          onClick={() => onTogglePaid(occ.occurrenceKey, occ)}
                        >
                          {occ.isVariable ? 'Pay Exact' : 'Mark Paid'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right: Notification Preferences & Browser Push Controls */}
        <aside className="card reminder-settings-card">
          <div className="card-head">
            <div className="card-title-group">
              <span className="section-eyebrow">NOTIFICATION ENGINE</span>
              <h3>
                <Bell size={18} className="inline-title-icon" /> Reminder Rules
              </h3>
            </div>
          </div>

          <p className="card-helper-text">
            Customize when Nudgy reminds you about upcoming commitments and payday arrivals.
          </p>

          <div className="rule-toggles-list">
            <RuleToggle
              title="3 Days Before Due Date"
              desc="Early heads-up so you can ensure funds are ready"
              checked={Boolean(reminderPrefs.threeDaysBefore)}
              onChange={() => toggleRule('threeDaysBefore')}
            />
            <RuleToggle
              title="1 Day Before Due Date"
              desc="Tomorrow reminder so no bill catches you off guard"
              checked={Boolean(reminderPrefs.oneDayBefore)}
              onChange={() => toggleRule('oneDayBefore')}
            />
            <RuleToggle
              title="On Actual Due Date"
              desc="Same-day alert for bills due today"
              checked={Boolean(reminderPrefs.onDueDate)}
              onChange={() => toggleRule('onDueDate')}
            />
            <RuleToggle
              title="Salary Expected Notification"
              desc="Notify when your monthly salary is arriving"
              checked={Boolean(reminderPrefs.onPayday)}
              onChange={() => toggleRule('onPayday')}
            />
            <RuleToggle
              title="Highlight Overdue Payments"
              desc="Keep unpaid past-due bills pinned until settled"
              checked={Boolean(reminderPrefs.showOverdue)}
              onChange={() => toggleRule('showOverdue')}
            />
          </div>

          <div className="browser-push-box">
            <h4>Browser &amp; Device Notifications</h4>
            <p>
              Status:{' '}
              <strong>
                {notificationPermission === 'granted'
                  ? 'Enabled in this browser'
                  : notificationPermission === 'denied'
                  ? 'Blocked in browser permissions'
                  : notificationPermission === 'unsupported'
                  ? 'In-app reminders active (Push unsupported)'
                  : 'Ready to enable'}
              </strong>
            </p>

            <div className="push-btn-stack">
              {notificationPermission !== 'granted' &&
                notificationPermission !== 'unsupported' && (
                  <button
                    type="button"
                    className="primary-btn full-width"
                    onClick={onEnableNotifications}
                  >
                    <Bell size={16} /> Enable Browser Notifications
                  </button>
                )}

              <button
                type="button"
                className="secondary-btn full-width"
                onClick={onSendTestNotification}
              >
                <Send size={15} /> Send Test Reminder Alert
              </button>

              {onExportIcs && (
                <button
                  type="button"
                  className="secondary-btn full-width"
                  onClick={onExportIcs}
                >
                  <CalendarPlus size={15} /> Sync Lock-Screen Calendar (.ics)
                </button>
              )}
            </div>
            <small className="field-hint" style={{ display: 'block', marginTop: '8px' }}>
              Syncing the <code>.ics</code> file adds automatic 3-day, 1-day, and 9 AM
              due-date lock-screen alerts to Apple Calendar, Google Calendar, or Outlook —
              even when Nudgy is closed.
            </small>
          </div>
        </aside>
      </div>
    </div>
  );
}

function ReminderCard({ alert, currency, onTogglePaid, onConfirmSalaryReceived }) {
  const gcalHref = alert.dueDate
    ? buildGoogleCalendarUrl({
        title: alert.title,
        dueDate: alert.dueDate,
        details: alert.message,
      })
    : null;

  return (
    <div className={`reminder-full-card ${alert.severity}`}>
      <div className="reminder-full-left">
        <div className="reminder-badge-line">
          <span className={`status-pill ${alert.severity}`}>{alert.badge}</span>
          {alert.occurrence?.category && (
            <span className="reminder-cat-label">{alert.occurrence.category}</span>
          )}
        </div>
        <strong>{alert.title}</strong>
        <p>{alert.message}</p>
      </div>

      <div className="reminder-full-right">
        <strong className="reminder-amt">{formatMoney(alert.amount, currency)}</strong>
        <div className="reminder-action-cluster">
          {gcalHref && (
            <a
              href={gcalHref}
              target="_blank"
              rel="noopener noreferrer"
              className="gcal-mini-link"
              title="Add to Google Calendar"
            >
              <ExternalLink size={12} /> Google Cal
            </a>
          )}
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
              <Check size={14} /> Confirm Salary
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function RuleToggle({ title, desc, checked, onChange }) {
  return (
    <label className="rule-toggle-row">
      <div className="rule-toggle-copy">
        <strong>{title}</strong>
        <span>{desc}</span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={`switch-pill ${checked ? 'on' : ''}`}
        onClick={onChange}
      >
        <span className="switch-thumb" />
      </button>
    </label>
  );
}
