import React, { useState, useRef } from 'react';
import {
  X,
  Wallet,
  CircleDollarSign,
  Trash2,
  Check,
  Sparkles,
  User,
  Copy,
  Download,
  Upload,
  LogOut,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { CATEGORIES, CURRENCIES } from '../data/defaultData';
import {
  MONTH_NAMES,
  WEEKDAY_NAMES,
  ordinal,
} from '../utils/dateUtils';
import { decodeSyncCode, encodeSyncCode } from '../utils/authUtils';

export function PaymentModal({
  payment,
  initialDay,
  initialIsPaid = false,
  currency = 'MYR',
  onClose,
  onSave,
  onDelete,
}) {
  const isEditing = Boolean(payment?.id);

  const [form, setForm] = useState({
    id: payment?.id || null,
    name: payment?.name || '',
    amount: payment?.amount ?? '',
    category: payment?.category || 'Loans',
    frequency: payment?.frequency || 'monthly',
    dueDay: payment?.dueDay ?? payment?.day ?? initialDay ?? 5,
    dueMonth: payment?.dueMonth ?? new Date().getMonth() + 1,
    weekday: payment?.weekday ?? 5,
    notes: payment?.notes || '',
    isPaid: Boolean(initialIsPaid),
  });

  const [confirmDelete, setConfirmDelete] = useState(false);

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.name.trim()) return;
    const payload = {
      ...(payment || {}),
      id: form.id,
      name: form.name.trim(),
      amount: Math.max(0, Number(form.amount) || 0),
      category: form.category,
      frequency: form.frequency,
      dueDay: Math.min(31, Math.max(1, Math.round(Number(form.dueDay) || 1))),
      dueMonth: Math.min(12, Math.max(1, Math.round(Number(form.dueMonth) || 1))),
      weekday: Math.min(6, Math.max(0, Math.round(Number(form.weekday) || 0))),
      notes: form.notes.trim(),
    };
    onSave(payload, form.isPaid);
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close-btn"
          aria-label="Close modal"
          onClick={onClose}
        >
          <X size={18} />
        </button>

        <div className="modal-header-block">
          <div className="modal-badge-icon">
            <Wallet size={20} />
          </div>
          <div>
            <span className="section-eyebrow">RECURRING COMMITMENT</span>
            <h2 id="payment-modal-title">
              {isEditing ? 'Edit Payment' : 'Add Monthly / Recurring Payment'}
            </h2>
          </div>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="field-group">
            <label htmlFor="pay-name">Payment Name</label>
            <input
              id="pay-name"
              type="text"
              required
              maxLength={60}
              placeholder="e.g. Car Loan, House Loan, Internet, Phone Bill"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              autoFocus
            />
          </div>

          <div className="field-row-2">
            <div className="field-group">
              <label htmlFor="pay-amount">Amount ({currency})</label>
              <input
                id="pay-amount"
                type="number"
                required
                min="0"
                step="0.01"
                placeholder="0.00"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
              />
            </div>

            <div className="field-group">
              <label htmlFor="pay-category">Category</label>
              <select
                id="pay-category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field-row-2">
            <div className="field-group">
              <label htmlFor="pay-freq">Payment Frequency</label>
              <select
                id="pay-freq"
                value={form.frequency}
                onChange={(e) => setForm({ ...form, frequency: e.target.value })}
              >
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>

            {form.frequency === 'monthly' && (
              <div className="field-group">
                <label htmlFor="pay-dueday">Due Date (Day of Month)</label>
                <select
                  id="pay-dueday"
                  value={form.dueDay}
                  onChange={(e) => setForm({ ...form, dueDay: Number(e.target.value) })}
                >
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      {ordinal(d)} of every month
                    </option>
                  ))}
                </select>
              </div>
            )}

            {form.frequency === 'weekly' && (
              <div className="field-group">
                <label htmlFor="pay-weekday">Weekly Due Day</label>
                <select
                  id="pay-weekday"
                  value={form.weekday}
                  onChange={(e) => setForm({ ...form, weekday: Number(e.target.value) })}
                >
                  {WEEKDAY_NAMES.map((name, idx) => (
                    <option key={name} value={idx}>
                      Every {name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {form.frequency === 'yearly' && (
              <div className="field-group">
                <label htmlFor="pay-duemonth">Annual Month</label>
                <select
                  id="pay-duemonth"
                  value={form.dueMonth}
                  onChange={(e) => setForm({ ...form, dueMonth: Number(e.target.value) })}
                >
                  {MONTH_NAMES.map((m, idx) => (
                    <option key={m} value={idx + 1}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {form.frequency === 'yearly' && (
            <div className="field-group">
              <label htmlFor="pay-yearly-day">Day of {MONTH_NAMES[form.dueMonth - 1]}</label>
              <select
                id="pay-yearly-day"
                value={form.dueDay}
                onChange={(e) => setForm({ ...form, dueDay: Number(e.target.value) })}
              >
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    {ordinal(d)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Payment Status Segmented Selector */}
          <div className="field-group">
            <label>Current Month Payment Status</label>
            <div className="status-choice-row">
              <button
                type="button"
                className={`status-choice-btn ${!form.isPaid ? 'selected unpaid' : ''}`}
                onClick={() => setForm({ ...form, isPaid: false })}
              >
                Unpaid
              </button>
              <button
                type="button"
                className={`status-choice-btn ${form.isPaid ? 'selected paid' : ''}`}
                onClick={() => setForm({ ...form, isPaid: true })}
              >
                <Check size={14} /> Paid
              </button>
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="pay-notes">Optional Notes</label>
            <input
              id="pay-notes"
              type="text"
              maxLength={100}
              placeholder="e.g. Auto-debit Maybank, Account #109283, JomPAY ref"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>

          <small className="field-hint">
            <Sparkles size={12} style={{ verticalAlign: '-2px' }} /> Shorter months (28, 29,
            or 30 days) automatically schedule end-of-month bills on the final day of the
            month.
          </small>

          <div className="modal-footer-actions">
            <button type="submit" className="primary-btn full-width">
              {isEditing ? 'Save Changes' : 'Add Recurring Payment'}
            </button>

            {isEditing && !confirmDelete && (
              <button
                type="button"
                className="modal-delete-trigger"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={14} /> Delete Payment
              </button>
            )}

            {isEditing && confirmDelete && (
              <div className="modal-delete-confirm-box">
                <span>Remove &ldquo;{payment.name}&rdquo; from recurring schedule?</span>
                <div className="modal-del-btns">
                  <button
                    type="button"
                    className="confirm-del-yes"
                    onClick={() => onDelete(payment.id)}
                  >
                    Yes, Delete
                  </button>
                  <button
                    type="button"
                    className="confirm-del-no"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

export function SalaryQuickModal({ salary, onClose, onSave }) {
  const [form, setForm] = useState({
    amount: salary?.amount ?? 6000,
    day: salary?.day ?? 25,
    currency: salary?.currency || 'MYR',
    employer: salary?.employer || 'Primary Monthly Salary',
  });

  function handleSubmit(e) {
    e.preventDefault();
    onSave({
      ...salary,
      amount: Math.max(0, Number(form.amount) || 0),
      day: Math.min(31, Math.max(1, Math.round(Number(form.day) || 25))),
      currency: form.currency,
      employer: form.employer.trim() || 'Monthly Salary',
    });
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="salary-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close-btn"
          aria-label="Close modal"
          onClick={onClose}
        >
          <X size={18} />
        </button>

        <div className="modal-header-block">
          <div className="modal-badge-icon teal">
            <CircleDollarSign size={20} />
          </div>
          <div>
            <span className="section-eyebrow">MONTHLY INCOME</span>
            <h2 id="salary-modal-title">Salary &amp; Payday Settings</h2>
          </div>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="field-group">
            <label htmlFor="qm-employer">Salary Label</label>
            <input
              id="qm-employer"
              type="text"
              maxLength={60}
              value={form.employer}
              onChange={(e) => setForm({ ...form, employer: e.target.value })}
            />
          </div>

          <div className="field-row-2">
            <div className="field-group">
              <label htmlFor="qm-amount">Expected Monthly Salary ({form.currency})</label>
              <input
                id="qm-amount"
                type="number"
                required
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
              />
            </div>

            <div className="field-group">
              <label htmlFor="qm-day">Payday of Month</label>
              <select
                id="qm-day"
                value={form.day}
                onChange={(e) => setForm({ ...form, day: Number(e.target.value) })}
              >
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    Every {ordinal(d)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="qm-currency">Currency</label>
            <select
              id="qm-currency"
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <button type="submit" className="primary-btn full-width">
            Save Salary Details
          </button>
        </form>
      </div>
    </div>
  );
}

export function AccountModal({
  user,
  workspaceData,
  lastSavedAt,
  onClose,
  onUpdateName,
  onImportWorkspace,
  onManualSave,
  onSignOut,
}) {
  const [displayName, setDisplayName] = useState(user?.name || '');
  const [copied, setCopied] = useState(false);
  const [pasteCode, setPasteCode] = useState('');
  const [importMsg, setImportMsg] = useState('');
  const fileInputRef = useRef(null);

  const syncCode = encodeSyncCode(user, workspaceData);

  async function handleCopySyncCode() {
    try {
      await navigator.clipboard.writeText(syncCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setImportMsg('Select and copy the Sync Code from the box below.');
    }
  }

  function handleApplySyncCode() {
    try {
      const parsed = decodeSyncCode(pasteCode);
      onImportWorkspace(parsed.workspace);
      setPasteCode('');
      setImportMsg('Workspace imported and saved to your account!');
    } catch (err) {
      setImportMsg(err.message || 'Invalid Sync Code');
    }
  }

  function handleDownloadBackup() {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        user: { name: user?.name, email: user?.email },
        workspace: workspaceData,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nudgy-backup-${(user?.name || 'account').toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleUploadFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const ws = parsed.workspace || parsed;
        if (!ws?.salary || !Array.isArray(ws?.payments)) {
          throw new Error('Invalid backup file format.');
        }
        onImportWorkspace(ws);
        setImportMsg('Backup file restored and saved!');
      } catch (err) {
        setImportMsg(err.message || 'Could not read backup file.');
      }
    };
    reader.readAsText(file);
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close-btn"
          aria-label="Close modal"
          onClick={onClose}
        >
          <X size={18} />
        </button>

        <div className="modal-header-block">
          <div className="modal-badge-icon teal">
            <User size={20} />
          </div>
          <div>
            <span className="section-eyebrow">ACCOUNT &amp; SAVED WORK</span>
            <h2 id="account-modal-title">{user?.name}</h2>
            <small className="account-email-sub">{user?.email}</small>
          </div>
        </div>

        <div className="saved-status-box">
          <CheckCircle2 size={18} />
          <div>
            <strong>All work auto-saved to your account</strong>
            <span>
              {lastSavedAt
                ? `Last saved at ${new Date(lastSavedAt).toLocaleTimeString('en-MY', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`
                : 'Synced in real time'}
            </span>
          </div>
          <button type="button" className="secondary-sm-btn" onClick={onManualSave}>
            Save Now
          </button>
        </div>

        {!user?.isDemo && (
          <form
            className="account-rename-row"
            onSubmit={(e) => {
              e.preventDefault();
              if (displayName.trim()) onUpdateName(displayName.trim());
            }}
          >
            <div className="field-group">
              <label htmlFor="acc-display-name">Display Name</label>
              <div className="inline-input-btn-row">
                <input
                  id="acc-display-name"
                  type="text"
                  maxLength={50}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
                <button type="submit" className="secondary-btn">
                  Update
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="sync-section-box">
          <h4>
            <RefreshCw size={14} /> Cross-Device Sync &amp; Backup
          </h4>
          <p>
            Moving between your computer and phone? Copy your Sync Code or download a JSON
            backup to transfer your entire workspace in seconds.
          </p>

          <div className="sync-btn-grid">
            <button type="button" className="secondary-btn" onClick={handleCopySyncCode}>
              <Copy size={15} /> {copied ? 'Sync Code Copied!' : 'Copy Sync Code'}
            </button>
            <button type="button" className="secondary-btn" onClick={handleDownloadBackup}>
              <Download size={15} /> Download Backup
            </button>
          </div>

          <div className="paste-sync-row">
            <input
              type="text"
              placeholder="Paste NUDGY2:... code from another device"
              value={pasteCode}
              onChange={(e) => setPasteCode(e.target.value)}
            />
            <button
              type="button"
              className="primary-btn"
              disabled={!pasteCode.trim()}
              onClick={handleApplySyncCode}
            >
              Restore
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleUploadFile}
          />
          <button
            type="button"
            className="link-btn"
            style={{ marginTop: '8px' }}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={13} /> Or upload a .json backup file
          </button>

          {importMsg && <p className="sync-feedback-msg">{importMsg}</p>}
        </div>

        <button type="button" className="signout-full-btn" onClick={onSignOut}>
          <LogOut size={16} /> Sign Out of {user?.name}
        </button>
      </div>
    </div>
  );
}
