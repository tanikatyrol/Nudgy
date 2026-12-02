import { createInitialData } from '../data/defaultData';
import { getToday } from './dateUtils';

const USERS_KEY = 'nudgy-auth-users-v1';
const SESSION_LOCAL_KEY = 'nudgy-auth-session-v1';
const SESSION_TEMP_KEY = 'nudgy-auth-session-temp-v1';
const WORKSPACE_PREFIX = 'nudgy-workspace-v2:';
const LEGACY_STORAGE_KEY = 'nudgy-finance-v2';

function isBrowser() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function userIdFromEmail(email) {
  const norm = normalizeEmail(email);
  let hash = 2166136261;
  for (let i = 0; i < norm.length; i++) {
    hash ^= norm.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `usr_${(hash >>> 0).toString(16)}`;
}

export async function hashPassword(email, password) {
  const payload = `nudgy-salt-v1::${normalizeEmail(email)}::${String(password)}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(payload);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h1 = 0xdeadbeef ^ payload.length;
  let h2 = 0x41c6ce57 ^ payload.length;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export function getRegisteredUsers() {
  if (!isBrowser()) return [];
  try {
    const raw = localStorage.getItem(USERS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveRegisteredUsers(users) {
  if (!isBrowser()) return;
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore storage quota
  }
}

export function hasLegacyUnsavedData() {
  if (!isBrowser()) return false;
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed && parsed.salary && Array.isArray(parsed.payments));
  } catch {
    return false;
  }
}

export function createBlankData() {
  return {
    version: 2,
    isSample: false,
    salary: {
      amount: 0,
      day: 25,
      currency: 'MYR',
      employer: 'Monthly Salary',
      savingsTargetPercent: 20,
      history: [],
    },
    payments: [],
    paidOccurrences: {},
    reminderPrefs: {
      threeDaysBefore: true,
      oneDayBefore: true,
      onDueDate: true,
      onPayday: true,
      showOverdue: true,
    },
    dismissedAlerts: {},
  };
}

function buildStarterWorkspace(starterMode) {
  if (starterMode === 'legacy' && isBrowser()) {
    try {
      const legacy = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) || 'null');
      if (legacy && legacy.salary && Array.isArray(legacy.payments)) {
        return legacy;
      }
    } catch {
      // fall through
    }
  }
  if (starterMode === 'blank') {
    return createBlankData();
  }
  return createInitialData(getToday());
}

export async function registerUser({
  name,
  email,
  password,
  starterMode = 'sample',
  remember = true,
}) {
  const cleanEmail = normalizeEmail(email);
  const cleanName = String(name || '').trim() || cleanEmail.split('@')[0] || 'My Account';

  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }
  if (!password || String(password).length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const initialWorkspace = buildStarterWorkspace(starterMode);

  // 1. Try server-backed account registration (/api/auth)
  try {
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'register',
        name: cleanName,
        email: cleanEmail,
        password,
        initialWorkspace,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Could not create account.');
    }
    if (data?.cloudConfigured && data?.user) {
      const sessionUser = {
        id: data.user.id,
        name: data.user.name,
        email: data.user.email,
        token: data.token,
      };
      saveLocalCacheWorkspace(sessionUser.id, data.workspace || initialWorkspace);
      saveSession(sessionUser, remember);
      return { user: sessionUser, workspace: data.workspace || initialWorkspace };
    }
  } catch (err) {
    if (err?.message && !err.message.includes('Failed to fetch') && !err.message.includes('JSON')) {
      throw err;
    }
  }

  // 2. Fallback to browser-persisted account store when cloud DB is not attached yet
  const users = getRegisteredUsers();
  if (users.some((u) => normalizeEmail(u.email) === cleanEmail)) {
    throw new Error('An account with this email already exists. Please sign in instead.');
  }

  const id = userIdFromEmail(cleanEmail);
  const passwordHash = await hashPassword(cleanEmail, password);
  const newUser = {
    id,
    name: cleanName,
    email: cleanEmail,
    passwordHash,
    createdAt: new Date().toISOString(),
  };

  saveRegisteredUsers([...users, newUser]);
  saveLocalCacheWorkspace(id, initialWorkspace);

  const publicUser = {
    id: newUser.id,
    name: newUser.name,
    email: newUser.email,
  };
  saveSession(publicUser, remember);
  return { user: publicUser, workspace: initialWorkspace };
}

export async function authenticateUser({ email, password, remember = true }) {
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail || !password) {
    throw new Error('Please enter both your email and password.');
  }

  // 1. Try server-backed sign in (/api/auth)
  try {
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'login',
        email: cleanEmail,
        password,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Invalid email or password.');
    }
    if (data?.cloudConfigured && data?.user) {
      const sessionUser = {
        id: data.user.id,
        name: data.user.name,
        email: data.user.email,
        token: data.token,
      };
      const ws =
        data.workspace && data.workspace.salary
          ? data.workspace
          : loadUserWorkspace(sessionUser.id);
      saveLocalCacheWorkspace(sessionUser.id, ws);
      saveSession(sessionUser, remember);
      return { user: sessionUser, workspace: ws };
    }
  } catch (err) {
    if (err?.message && !err.message.includes('Failed to fetch') && !err.message.includes('JSON')) {
      throw err;
    }
  }

  // 2. Fallback to browser-persisted account store
  const users = getRegisteredUsers();
  const found = users.find((u) => normalizeEmail(u.email) === cleanEmail);
  if (!found) {
    throw new Error('Invalid email or password. Please check your credentials or create an account.');
  }

  const candidateHash = await hashPassword(cleanEmail, password);
  if (candidateHash !== found.passwordHash) {
    throw new Error('Incorrect password. Please try again.');
  }

  const publicUser = {
    id: found.id,
    name: found.name,
    email: found.email,
  };
  const ws = loadUserWorkspace(publicUser.id);
  saveSession(publicUser, remember);
  return { user: publicUser, workspace: ws };
}

export function getStoredSession() {
  if (!isBrowser()) return null;
  try {
    const sessionRaw =
      sessionStorage.getItem(SESSION_TEMP_KEY) || localStorage.getItem(SESSION_LOCAL_KEY);
    if (!sessionRaw) return null;
    const parsed = JSON.parse(sessionRaw);
    if (parsed?.isDemo || parsed?.id === 'usr_demo_workspace') {
      clearSession();
      return null;
    }
    if (parsed && parsed.id && parsed.email) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSession(user, remember = true) {
  if (!isBrowser()) return;
  const serialized = JSON.stringify(user);
  try {
    if (remember) {
      localStorage.setItem(SESSION_LOCAL_KEY, serialized);
      sessionStorage.removeItem(SESSION_TEMP_KEY);
    } else {
      sessionStorage.setItem(SESSION_TEMP_KEY, serialized);
      localStorage.removeItem(SESSION_LOCAL_KEY);
    }
  } catch {
    // ignore
  }
}

export function clearSession() {
  if (!isBrowser()) return;
  try {
    localStorage.removeItem(SESSION_LOCAL_KEY);
    sessionStorage.removeItem(SESSION_TEMP_KEY);
  } catch {
    // ignore
  }
}

export async function updateUserProfile(user, updates) {
  const nextName = String(updates?.name || user?.name || '').trim() || user?.name;

  if (user?.token) {
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({ action: 'profile', name: nextName }),
      });
      const data = await res.json();
      if (res.ok && data?.cloudConfigured && data?.user) {
        const refreshed = {
          ...user,
          name: data.user.name,
          token: data.token || user.token,
        };
        const isRemembered = isBrowser() && Boolean(localStorage.getItem(SESSION_LOCAL_KEY));
        saveSession(refreshed, isRemembered);
        return refreshed;
      }
    } catch {
      // fall through to local update
    }
  }

  if (isBrowser() && user?.id) {
    const users = getRegisteredUsers();
    const nextUsers = users.map((u) => (u.id === user.id ? { ...u, name: nextName } : u));
    saveRegisteredUsers(nextUsers);

    const nextSession = { ...user, name: nextName };
    const isRemembered = Boolean(localStorage.getItem(SESSION_LOCAL_KEY));
    saveSession(nextSession, isRemembered);
    return nextSession;
  }
  return { ...user, name: nextName };
}

export function loadUserWorkspace(userId) {
  if (!isBrowser() || !userId) {
    return createInitialData(getToday());
  }
  try {
    const raw = localStorage.getItem(`${WORKSPACE_PREFIX}${userId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.salary && Array.isArray(parsed.payments)) {
        return parsed;
      }
    }
  } catch {
    // fall back
  }
  const fresh = createInitialData(getToday());
  saveLocalCacheWorkspace(userId, fresh);
  return fresh;
}

export function saveLocalCacheWorkspace(userId, workspaceData) {
  if (!isBrowser() || !userId) return null;
  try {
    const stamped = {
      ...workspaceData,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(`${WORKSPACE_PREFIX}${userId}`, JSON.stringify(stamped));
    return stamped.updatedAt;
  } catch {
    return null;
  }
}

export async function fetchRemoteWorkspace(user) {
  if (!user?.token) return null;
  try {
    const res = await fetch('/api/workspace', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${user.token}`,
      },
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.cloudConfigured && data?.workspace?.salary) {
      saveLocalCacheWorkspace(user.id, data.workspace);
      return data.workspace;
    }
  } catch {
    // offline or unavailable
  }
  return null;
}

export async function persistWorkspace(user, workspaceData) {
  if (!user?.id) return null;
  const localTs = saveLocalCacheWorkspace(user.id, workspaceData);

  if (user.token) {
    try {
      const res = await fetch('/api/workspace', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({ workspace: workspaceData }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.updatedAt) return data.updatedAt;
      }
    } catch {
      // keep local cache timestamp if offline
    }
  }
  return localTs;
}
