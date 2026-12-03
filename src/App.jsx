import React, { useState, useEffect, useMemo } from 'react';
import {
  LayoutDashboard,
  Wallet,
  Calendar as CalendarIcon,
  PieChart,
  CircleDollarSign,
  Bell,
  Plus,
  Sun,
  Moon,
  Menu,
  X,
  CheckCircle2,
  RotateCcw,
  Check,
  ChevronRight,
  LogOut,
  Save,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { createInitialData } from './data/defaultData';
import {
  clampDate,
  formatDateISO,
  formatMoney,
  formatMonthKey,
  getActiveReminders,
  getBillsBeforePayday,
  getExtraIncomesForMonth,
  getNextSalaryInfo,
  getOccurrencesForMonth,
  getToday,
} from './utils/dateUtils';
import { downloadNudgyIcs } from './utils/icsUtils';
import {
  clearSession,
  fetchRemoteWorkspace,
  getStoredSession,
  loadUserWorkspace,
  persistWorkspace,
  saveLocalCacheWorkspace,
  updateUserProfile,
} from './utils/authUtils';
import AuthScreen from './components/AuthScreen';
import DashboardView from './components/DashboardView';
import PaymentsView from './components/PaymentsView';
import CalendarView from './components/CalendarView';
import SummaryView from './components/SummaryView';
import SalaryView from './components/SalaryView';
import RemindersView from './components/RemindersView';
import OnboardingModal from './components/OnboardingModal';
import {
  AccountModal,
  MarkPaidModal,
  PaymentModal,
  SalaryQuickModal,
} from './components/Modals';

const THEME_KEY = 'nudgy-theme';
const NOTIFIED_KEY = 'nudgy-notified-v2';

function makeId(prefix = 'id') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

const NAV_ITEMS = [
  { id: 'Dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'Payments', label: 'Payments', icon: Wallet },
  { id: 'Calendar', label: 'Calendar', icon: CalendarIcon },
  { id: 'Summary', label: 'Financial Summary', icon: PieChart },
  { id: 'Salary', label: 'Salary', icon: CircleDollarSign },
  { id: 'Reminders', label: 'Reminders', icon: Bell, showBadge: true },
];

export default function App() {
  const [today, setToday] = useState(() => getToday());

  // Refresh `today` across midnight if app stays open
  useEffect(() => {
    const timer = setInterval(() => {
      const next = getToday();
      setToday((prev) => (formatDateISO(prev) !== formatDateISO(next) ? next : prev));
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  const [user, setUser] = useState(() => getStoredSession());

  const [data, setData] = useState(() => {
    const existingSession = getStoredSession();
    if (existingSession?.id) {
      return loadUserWorkspace(existingSession.id);
    }
    return createInitialData(getToday());
  });

  const [lastSavedAt, setLastSavedAt] = useState(() => data?.updatedAt || null);

  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) || 'light';
    } catch {
      return 'light';
    }
  });

  const [activeTab, setActiveTab] = useState('Dashboard');
  const [selectedMonth, setSelectedMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bellDrawerOpen, setBellDrawerOpen] = useState(false);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(null);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handler = (e) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const [notificationPermission, setNotificationPermission] = useState(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission;
  });

  // Hydrate latest workspace from server when restoring a signed-in session
  useEffect(() => {
    let cancelled = false;
    if (!user?.token) return undefined;
    fetchRemoteWorkspace(user).then((remoteWs) => {
      if (!cancelled && remoteWs) {
        setData(remoteWs);
        if (remoteWs.updatedAt) setLastSavedAt(remoteWs.updatedAt);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.token]);

  // Auto-save signed-in user's workspace whenever `data` changes
  useEffect(() => {
    if (!user?.id) return undefined;
    const localTs = saveLocalCacheWorkspace(user.id, data);
    if (localTs) setLastSavedAt(localTs);

    if (!user?.token) return undefined;
    const timer = setTimeout(() => {
      persistWorkspace(user, data).then((remoteTs) => {
        if (remoteTs) setLastSavedAt(remoteTs);
      });
    }, 400);
    return () => clearTimeout(timer);
  }, [user, data]);

  // Apply and persist light/dark mode
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#07131a' : '#f2f7f8');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Auto-hide toast notifications
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const showToast = (message, tone = 'default') => {
    setToast({ message, tone, id: Date.now() });
  };

  function handleAuthenticated(authenticatedUser, workspaceFromAuth, welcomeMessage) {
    const loaded =
      workspaceFromAuth && workspaceFromAuth.salary
        ? workspaceFromAuth
        : loadUserWorkspace(authenticatedUser.id);
    setData(loaded);
    setUser(authenticatedUser);
    setActiveTab('Dashboard');
    setSelectedMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    if (welcomeMessage) {
      showToast(welcomeMessage);
    }
  }

  async function handleSignOut() {
    if (user?.id) {
      await persistWorkspace(user, data);
    }
    clearSession();
    setModal(null);
    setMobileMenuOpen(false);
    setBellDrawerOpen(false);
    setUser(null);
    showToast('Signed out — your work is saved to your account');
  }

  async function handleManualSave() {
    if (!user?.id) return;
    const ts = await persistWorkspace(user, data);
    if (ts) setLastSavedAt(ts);
    showToast(`Saved to ${user.email}`);
  }

  const currency = data.salary?.currency || 'MYR';
  const currentMonthDate = useMemo(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
    [today]
  );
  const currentMonthKey = formatMonthKey(today.getFullYear(), today.getMonth());

  const salaryInfo = useMemo(
    () => getNextSalaryInfo(data.salary, today),
    [data.salary, today]
  );

  const currentOccurrences = useMemo(
    () =>
      getOccurrencesForMonth(
        data.payments,
        data.paidOccurrences,
        today.getFullYear(),
        today.getMonth(),
        today
      ),
    [data.payments, data.paidOccurrences, today]
  );

  const billsBeforePayday = useMemo(
    () =>
      getBillsBeforePayday(
        data.payments,
        data.paidOccurrences,
        salaryInfo.nextDate,
        today
      ),
    [data.payments, data.paidOccurrences, salaryInfo.nextDate, today]
  );

  const reminders = useMemo(
    () =>
      getActiveReminders(
        data.payments,
        data.paidOccurrences,
        data.salary,
        data.reminderPrefs,
        today
      ),
    [data.payments, data.paidOccurrences, data.salary, data.reminderPrefs, today]
  );

  const salaryReceivedThisMonth = useMemo(
    () => (data.salary?.history || []).some((h) => h.monthKey === currentMonthKey),
    [data.salary, currentMonthKey]
  );

  const { total: currentExtraIncomeTotal } = useMemo(
    () => getExtraIncomesForMonth(data.extraIncomes, currentMonthKey),
    [data.extraIncomes, currentMonthKey]
  );

  // Browser Web Notification dispatcher for due/3d/1d/payday reminders
  useEffect(() => {
    if (!user || notificationPermission !== 'granted') return;
    const todayISO = formatDateISO(today);
    let sentMap = {};
    try {
      sentMap = JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '{}');
    } catch {
      sentMap = {};
    }

    let updated = false;
    for (const alert of reminders.alerts) {
      const dedupeKey = `${todayISO}::${user.id}::${alert.id}`;
      if (!sentMap[dedupeKey]) {
        try {
          new Notification(`Nudgy · ${alert.badge}`, {
            body: `${alert.title} — ${alert.message}`,
          });
          sentMap[dedupeKey] = true;
          updated = true;
        } catch {
          // ignore if blocked by iframe/OS
        }
      }
    }

    if (updated) {
      const pruned = Object.fromEntries(
        Object.entries(sentMap).filter(([k]) => k.startsWith(todayISO))
      );
      try {
        localStorage.setItem(NOTIFIED_KEY, JSON.stringify(pruned));
      } catch {
        // ignore
      }
    }
  }, [user, reminders.alerts, notificationPermission, today]);

  // If no user session is active, render Sign In / Create Account screen
  if (!user) {
    return (
      <>
        <AuthScreen
          theme={theme}
          onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          onAuthenticated={handleAuthenticated}
        />
        {toast && (
          <div className="toast-banner" role="status" aria-live="polite">
            <CheckCircle2 size={17} />
            <span>{toast.message}</span>
          </div>
        )}
      </>
    );
  }

  async function handleEnableNotifications() {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      showToast('In-app reminders are active (Browser Push API unsupported here)');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotificationPermission(perm);
      if (perm === 'granted') {
        showToast('Browser notifications enabled!');
      } else {
        showToast('Permission not granted — in-app reminders remain active');
      }
    } catch {
      showToast('In-app reminders remain active');
    }
  }

  function handleSendTestNotification() {
    if (notificationPermission === 'granted' && 'Notification' in window) {
      try {
        new Notification('Nudgy Reminder Test', {
          body: `Next payday (${formatMoney(salaryInfo.expectedAmount, currency)}) arrives in ${salaryInfo.daysUntil} days!`,
        });
      } catch {
        // fallback to toast
      }
    }
    showToast(
      `Test Reminder: ${reminders.alerts.length} active alert(s) · Payday in ${salaryInfo.daysUntil} days!`
    );
  }

  function handleTogglePaid(occurrenceKey, occurrenceObj = null) {
    const alreadyPaid = Boolean(data.paidOccurrences?.[occurrenceKey]);
    if (!alreadyPaid && occurrenceObj?.isVariable) {
      setModal({ type: 'mark-paid', occurrence: occurrenceObj });
      return;
    }

    setData((prev) => {
      const nextPaid = { ...(prev.paidOccurrences || {}) };
      const wasPaid = Boolean(nextPaid[occurrenceKey]);
      if (wasPaid) {
        delete nextPaid[occurrenceKey];
      } else {
        nextPaid[occurrenceKey] = {
          paidAt: formatDateISO(today),
          actualAmount: occurrenceObj ? Number(occurrenceObj.budgetAmount ?? occurrenceObj.amount) : undefined,
        };
      }
      showToast(wasPaid ? 'Marked payment as unpaid' : 'Payment marked as paid & saved!');
      return {
        ...prev,
        paidOccurrences: nextPaid,
      };
    });
  }

  function handleConfirmMarkPaid(occurrenceKey, { actualAmount, paidNote }) {
    setData((prev) => ({
      ...prev,
      isSample: false,
      paidOccurrences: {
        ...(prev.paidOccurrences || {}),
        [occurrenceKey]: {
          paidAt: formatDateISO(today),
          actualAmount,
          paidNote,
        },
      },
    }));
    setModal(null);
    showToast(`Recorded ${formatMoney(actualAmount, currency)} payment!`);
  }

  function handleMarkUnpaidFromModal(occurrenceKey) {
    setData((prev) => {
      const nextPaid = { ...(prev.paidOccurrences || {}) };
      delete nextPaid[occurrenceKey];
      return { ...prev, paidOccurrences: nextPaid };
    });
    setModal(null);
    showToast('Marked back as unpaid');
  }

  function handleAddExtraIncome(entry) {
    setData((prev) => ({
      ...prev,
      isSample: false,
      extraIncomes: [entry, ...(prev.extraIncomes || [])],
    }));
    showToast(`Added +${formatMoney(entry.amount, currency)} (${entry.label})`);
  }

  function handleDeleteExtraIncome(id) {
    setData((prev) => ({
      ...prev,
      extraIncomes: (prev.extraIncomes || []).filter((item) => item.id !== id),
    }));
    showToast('Removed extra income entry');
  }

  function handleExportIcs() {
    downloadNudgyIcs({
      salary: data.salary,
      payments: data.payments,
      paidOccurrences: data.paidOccurrences,
      monthsAhead: 6,
      today,
    });
    showToast('Calendar file (.ics) downloaded — open it to add lock-screen reminders!');
  }

  async function handleInstallApp() {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    if (choice?.outcome === 'accepted') {
      showToast('Nudgy installed to your device!');
      setDeferredInstallPrompt(null);
    }
  }

  function handleCompleteOnboarding({ salary: nextSalary, payments: nextPayments }) {
    setData((prev) => ({
      ...prev,
      isSample: false,
      needsOnboarding: false,
      salary: nextSalary,
      payments: nextPayments,
      paidOccurrences: {},
    }));
    setModal(null);
    showToast('Your personalized workspace is ready & saved!');
  }

  function handleSavePayment(paymentPayload, markPaidForView) {
    const isUpdate = Boolean(paymentPayload.id);
    const savedPayment = {
      ...paymentPayload,
      id: paymentPayload.id || makeId('pay'),
    };

    const targetYear =
      activeTab === 'Payments' || activeTab === 'Calendar'
        ? selectedMonth.getFullYear()
        : today.getFullYear();
    const targetMonth =
      activeTab === 'Payments' || activeTab === 'Calendar'
        ? selectedMonth.getMonth()
        : today.getMonth();

    setData((prev) => {
      const nextPayments = isUpdate
        ? prev.payments.map((p) => (p.id === savedPayment.id ? savedPayment : p))
        : [...prev.payments, savedPayment];

      const nextPaid = { ...(prev.paidOccurrences || {}) };
      const occsForSaved = getOccurrencesForMonth(
        [savedPayment],
        nextPaid,
        targetYear,
        targetMonth,
        today
      );

      if (modal?.occurrenceKey) {
        if (markPaidForView) {
          nextPaid[modal.occurrenceKey] = { paidAt: formatDateISO(today) };
        } else {
          delete nextPaid[modal.occurrenceKey];
        }
      } else {
        for (const occ of occsForSaved) {
          if (markPaidForView) {
            nextPaid[occ.occurrenceKey] = { paidAt: formatDateISO(today) };
          } else {
            delete nextPaid[occ.occurrenceKey];
          }
        }
      }

      return {
        ...prev,
        isSample: false,
        payments: nextPayments,
        paidOccurrences: nextPaid,
      };
    });

    setModal(null);
    showToast(isUpdate ? `Saved changes to "${savedPayment.name}"` : `Added & saved "${savedPayment.name}"`);
  }

  function handleDeletePayment(paymentId) {
    setData((prev) => {
      const target = prev.payments.find((p) => p.id === paymentId);
      const nextPaid = Object.fromEntries(
        Object.entries(prev.paidOccurrences || {}).filter(
          ([k]) => !k.startsWith(`${paymentId}::`)
        )
      );
      if (target) {
        showToast(`Deleted "${target.name}"`);
      }
      return {
        ...prev,
        isSample: false,
        payments: prev.payments.filter((p) => p.id !== paymentId),
        paidOccurrences: nextPaid,
      };
    });
    setModal(null);
  }

  function handleSaveSalary(nextSalary) {
    setData((prev) => ({
      ...prev,
      isSample: false,
      salary: {
        ...prev.salary,
        ...nextSalary,
      },
    }));
    setModal(null);
    showToast('Salary settings saved to your account');
  }

  function handleConfirmSalaryReceived() {
    if (salaryReceivedThisMonth) {
      showToast('This month’s salary is already logged');
      return;
    }
    const payDate = clampDate(today.getFullYear(), today.getMonth(), data.salary.day);
    const entry = {
      id: makeId('sal-hist'),
      dateISO: formatDateISO(today < payDate ? today : payDate),
      monthKey: currentMonthKey,
      amount: Number(data.salary.amount) || 0,
      note: 'Monthly salary received',
      status: 'Received',
    };
    setData((prev) => ({
      ...prev,
      salary: {
        ...prev.salary,
        history: [entry, ...(prev.salary.history || [])],
      },
    }));
    showToast('Salary payment recorded & saved!');
  }

  function handleAddSalaryRecord(entry) {
    setData((prev) => ({
      ...prev,
      isSample: false,
      salary: {
        ...prev.salary,
        history: [entry, ...(prev.salary.history || [])],
      },
    }));
    showToast('Salary record added & saved');
  }

  function handleDeleteSalaryRecord(recordId) {
    setData((prev) => ({
      ...prev,
      salary: {
        ...prev.salary,
        history: (prev.salary.history || []).filter((r) => r.id !== recordId),
      },
    }));
    showToast('Salary record removed');
  }

  function handleUpdateSavingsTarget(pct) {
    setData((prev) => ({
      ...prev,
      salary: {
        ...prev.salary,
        savingsTargetPercent: pct,
      },
    }));
  }

  function handleUpdateReminderPrefs(nextPrefs) {
    setData((prev) => ({
      ...prev,
      reminderPrefs: nextPrefs,
    }));
  }

  function handleResetSampleData() {
    const fresh = createInitialData(today);
    setData(fresh);
    setSelectedMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setConfirmReset(false);
    showToast('Sample MYR data restored');
  }

  function openEditPaymentModal(payment, occurrenceKey) {
    let initialIsPaid = false;
    if (occurrenceKey) {
      initialIsPaid = Boolean(data.paidOccurrences?.[occurrenceKey]);
    } else if (payment) {
      const mOccs = getOccurrencesForMonth(
        [payment],
        data.paidOccurrences,
        today.getFullYear(),
        today.getMonth(),
        today
      );
      initialIsPaid = mOccs.length > 0 && mOccs.every((o) => o.isPaid);
    }
    setModal({
      type: 'payment',
      payment,
      occurrenceKey,
      initialIsPaid,
    });
  }

  function navigateTo(tabId) {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
    setBellDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];
  const userInitial = (user.name || user.email || 'U').charAt(0).toUpperCase();

  return (
    <div className="app-layout">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="mobile-overlay"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside className={`sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-logo">N</div>
          <div className="brand-text">
            <strong>
              Nudgy<span>.</span>
            </strong>
            <small>Salary &amp; Bills Assistant</small>
          </div>
          <button
            type="button"
            className="mobile-close-btn"
            aria-label="Close navigation"
            onClick={() => setMobileMenuOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <button
          type="button"
          className="sidebar-quick-add"
          onClick={() => {
            setMobileMenuOpen(false);
            setModal({ type: 'payment', initialIsPaid: false });
          }}
        >
          <Plus size={16} /> New Payment
        </button>

        <div className="sidebar-section-label">NAVIGATION</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isSelected = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`sidebar-link ${isSelected ? 'active' : ''}`}
                onClick={() => navigateTo(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.showBadge && reminders.alerts.length > 0 && (
                  <span className="nav-alert-badge">{reminders.alerts.length}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-payday-mini">
            <span className="mini-eyebrow">NEXT PAYDAY</span>
            <strong>
              {salaryInfo.daysUntil === 0
                ? 'Arrives Today!'
                : `In ${salaryInfo.daysUntil} ${salaryInfo.daysUntil === 1 ? 'day' : 'days'}`}
            </strong>
            <small>{formatMoney(salaryInfo.expectedAmount, currency)}</small>
          </div>

          {/* Signed-in User Profile Card */}
          <div className="sidebar-user-card">
            <button
              type="button"
              className="sidebar-user-main"
              title="Account & Saved Backup"
              onClick={() => {
                setMobileMenuOpen(false);
                setModal({ type: 'account' });
              }}
            >
              <span className="user-avatar-badge">
                {user.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="user-avatar-img"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  userInitial
                )}
              </span>
              <span className="sidebar-user-copy">
                <strong>{user.name}</strong>
                <small>{user.email}</small>
              </span>
            </button>
            <button
              type="button"
              className="sidebar-signout-icon"
              title="Sign out"
              aria-label="Sign out"
              onClick={handleSignOut}
            >
              <LogOut size={15} />
            </button>
          </div>

          <div className="sidebar-utility-row">
            <button
              type="button"
              className="utility-btn"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>

            {!confirmReset ? (
              <button
                type="button"
                className="utility-btn subtle"
                title="Restore initial sample bills and salary"
                onClick={() => setConfirmReset(true)}
              >
                <RotateCcw size={14} />
                <span>Sample</span>
              </button>
            ) : (
              <div className="reset-inline-confirm">
                <button
                  type="button"
                  className="confirm-del-yes"
                  onClick={handleResetSampleData}
                >
                  Reset
                </button>
                <button
                  type="button"
                  className="confirm-del-no"
                  onClick={() => setConfirmReset(false)}
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-wrapper">
        <header className="top-header">
          <div className="header-left">
            <button
              type="button"
              className="hamburger-btn"
              aria-label="Open menu"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu size={20} />
            </button>
            <div className="page-heading">
              <h1>{activeNavMeta.label}</h1>
              <span className="header-date-label">
                {today.toLocaleDateString('en-MY', {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
            </div>
          </div>

          <div className="header-right">
            {deferredInstallPrompt && (
              <button
                type="button"
                className="save-work-pill header-install-btn"
                title="Install Nudgy as an app on your phone or computer"
                onClick={handleInstallApp}
              >
                <Smartphone size={14} />
                <span>Install App</span>
              </button>
            )}

            {/* Save Work Button */}
            <button
              type="button"
              className="save-work-pill header-save-btn"
              title="Save all work to your account"
              onClick={handleManualSave}
            >
              <Save size={14} />
              <span>Save</span>
            </button>

            <button
              type="button"
              className="header-icon-btn header-theme-btn"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <div className="bell-dropdown-anchor">
              <button
                type="button"
                className="header-icon-btn"
                aria-label="Open reminders"
                onClick={() => setBellDrawerOpen(!bellDrawerOpen)}
              >
                <Bell size={18} />
                {reminders.alerts.length > 0 && (
                  <span className="bell-count">{reminders.alerts.length}</span>
                )}
              </button>

              {bellDrawerOpen && (
                <>
                  <div
                    className="transparent-clickaway"
                    onClick={() => setBellDrawerOpen(false)}
                  />
                  <div className="bell-popover" role="dialog" aria-label="Active reminders">
                    <div className="bell-popover-head">
                      <strong>Reminders ({reminders.alerts.length})</strong>
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => navigateTo('Reminders')}
                      >
                        Manage All <ChevronRight size={13} />
                      </button>
                    </div>

                    {reminders.alerts.length === 0 ? (
                      <div className="bell-empty">
                        <CheckCircle2 size={20} />
                        <span>All caught up! No urgent alerts today.</span>
                      </div>
                    ) : (
                      <div className="bell-items">
                        {reminders.alerts.slice(0, 5).map((alert) => (
                          <div key={alert.id} className="bell-item">
                            <div className="bell-item-info">
                              <span className={`status-pill ${alert.severity}`}>
                                {alert.badge}
                              </span>
                              <strong>{alert.title}</strong>
                              <small>{alert.message}</small>
                            </div>
                            {alert.occurrence && (
                              <button
                                type="button"
                                className="bell-pay-btn"
                                title="Mark as paid"
                                onClick={() =>
                                  handleTogglePaid(alert.occurrence.occurrenceKey)
                                }
                              >
                                <Check size={14} />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              className="header-profile-chip"
              title="Account & Saved Work"
              onClick={() => setModal({ type: 'account' })}
            >
              <span className="user-avatar-sm">
                {user.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="user-avatar-img"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  userInitial
                )}
              </span>
              <span className="header-profile-name">{user.name.split(' ')[0]}</span>
            </button>

            <button
              type="button"
              className="primary-btn header-add-btn"
              onClick={() => setModal({ type: 'payment', initialIsPaid: false })}
            >
              <Plus size={16} />
              <span>Add Payment</span>
            </button>
          </div>
        </header>

        <main className="page-content">
          {activeTab === 'Dashboard' && (
            <DashboardView
              salary={data.salary}
              salaryInfo={salaryInfo}
              extraIncomeTotal={currentExtraIncomeTotal}
              currentMonthDate={currentMonthDate}
              currentOccurrences={currentOccurrences}
              billsBeforePayday={billsBeforePayday}
              reminders={reminders}
              isSample={data.isSample}
              onDismissSample={() => setData((d) => ({ ...d, isSample: false }))}
              onOpenOnboarding={() => setModal({ type: 'onboarding' })}
              onEditSalary={() => setModal({ type: 'salary' })}
              onConfirmSalaryReceived={handleConfirmSalaryReceived}
              salaryReceivedThisMonth={salaryReceivedThisMonth}
              onAddPayment={() => setModal({ type: 'payment', initialIsPaid: false })}
              onEditPayment={(payment) => openEditPaymentModal(payment)}
              onTogglePaid={handleTogglePaid}
              onNavigate={navigateTo}
            />
          )}

          {activeTab === 'Payments' && (
            <PaymentsView
              payments={data.payments}
              paidOccurrences={data.paidOccurrences}
              selectedMonth={selectedMonth}
              onChangeMonth={setSelectedMonth}
              today={today}
              currency={currency}
              onAddPayment={() => setModal({ type: 'payment', initialIsPaid: false })}
              onEditPayment={(payment, occKey) => openEditPaymentModal(payment, occKey)}
              onDeletePayment={handleDeletePayment}
              onTogglePaid={handleTogglePaid}
              onOpenMarkPaidModal={(occ) => setModal({ type: 'mark-paid', occurrence: occ })}
            />
          )}

          {activeTab === 'Calendar' && (
            <CalendarView
              salary={data.salary}
              payments={data.payments}
              paidOccurrences={data.paidOccurrences}
              selectedMonth={selectedMonth}
              onChangeMonth={setSelectedMonth}
              today={today}
              onTogglePaid={handleTogglePaid}
              onAddPaymentOnDay={(dateObj) =>
                setModal({
                  type: 'payment',
                  initialDay: dateObj.getDate(),
                  initialIsPaid: false,
                })
              }
              onEditPayment={(payment, occKey) => openEditPaymentModal(payment, occKey)}
              onExportIcs={handleExportIcs}
            />
          )}

          {activeTab === 'Summary' && (
            <SummaryView
              salary={data.salary}
              extraIncomes={data.extraIncomes || []}
              payments={data.payments}
              paidOccurrences={data.paidOccurrences}
              selectedMonth={selectedMonth}
              onChangeMonth={setSelectedMonth}
              today={today}
              onUpdateSavingsTarget={handleUpdateSavingsTarget}
            />
          )}

          {activeTab === 'Salary' && (
            <SalaryView
              salary={data.salary}
              salaryInfo={salaryInfo}
              extraIncomes={data.extraIncomes || []}
              today={today}
              onSaveSalary={handleSaveSalary}
              onAddSalaryRecord={handleAddSalaryRecord}
              onDeleteSalaryRecord={handleDeleteSalaryRecord}
              onAddExtraIncome={handleAddExtraIncome}
              onDeleteExtraIncome={handleDeleteExtraIncome}
            />
          )}

          {activeTab === 'Reminders' && (
            <RemindersView
              reminders={reminders}
              reminderPrefs={data.reminderPrefs || {}}
              onUpdateReminderPrefs={handleUpdateReminderPrefs}
              notificationPermission={notificationPermission}
              onEnableNotifications={handleEnableNotifications}
              onSendTestNotification={handleSendTestNotification}
              onExportIcs={handleExportIcs}
              onTogglePaid={handleTogglePaid}
              onConfirmSalaryReceived={handleConfirmSalaryReceived}
              currency={currency}
            />
          )}
        </main>

        {/* Mobile Bottom Tab Bar */}
        <nav className="mobile-bottom-nav" aria-label="Mobile quick navigation">
          {NAV_ITEMS.slice(0, 5).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`mob-tab ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => navigateTo(item.id)}
              >
                <Icon size={19} />
                <span>{item.id === 'Summary' ? 'Summary' : item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Modals */}
      {modal?.type === 'payment' && (
        <PaymentModal
          payment={modal.payment}
          initialDay={modal.initialDay}
          initialIsPaid={modal.initialIsPaid}
          currency={currency}
          onClose={() => setModal(null)}
          onSave={handleSavePayment}
          onDelete={handleDeletePayment}
        />
      )}

      {(modal?.type === 'onboarding' || data.needsOnboarding) && (
        <OnboardingModal
          initialSalary={data.salary}
          onClose={() => {
            if (data.needsOnboarding) {
              setData((d) => ({ ...d, needsOnboarding: false }));
            }
            setModal(null);
          }}
          onComplete={handleCompleteOnboarding}
        />
      )}

      {modal?.type === 'mark-paid' && modal.occurrence && (
        <MarkPaidModal
          occurrence={modal.occurrence}
          currency={currency}
          onClose={() => setModal(null)}
          onConfirmPaid={handleConfirmMarkPaid}
          onMarkUnpaid={handleMarkUnpaidFromModal}
        />
      )}

      {modal?.type === 'salary' && (
        <SalaryQuickModal
          salary={data.salary}
          onClose={() => setModal(null)}
          onSave={handleSaveSalary}
        />
      )}

      {modal?.type === 'account' && (
        <AccountModal
          user={user}
          workspaceData={data}
          lastSavedAt={lastSavedAt}
          onClose={() => setModal(null)}
          onUpdateName={async (nextName) => {
            const updated = await updateUserProfile(user, { name: nextName });
            setUser((prev) => ({ ...prev, ...updated, name: updated?.name || nextName }));
            showToast('Display name updated');
          }}
          onImportWorkspace={(importedWs) => {
            setData(importedWs);
            showToast('Workspace restored & saved to your account!');
          }}
          onManualSave={handleManualSave}
          onSignOut={handleSignOut}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="toast-banner" role="status" aria-live="polite">
          <CheckCircle2 size={17} />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
