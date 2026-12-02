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

/**
 * Salted SHA-256 hash using Web Crypto API (with pure-JS fallback for non-HTTPS local IPs).
 */
export async function hashPassword(email, password) {
  const payload = `nudgy-salt-v1::${normalizeEmail(email)}::${String(password)}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(payload);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash if Web Crypto unavailable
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

export async function registerUser({
  name,
  email,
  password,
  starterMode = 'sample', // 'sample' | 'blank' | 'legacy'
  remember = true,
}) {
  const cleanEmail = normalizeEmail(email);
  const cleanName = String(name || '').trim() || cleanEmail.split('@')[0] || 'My Space';

  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }
  if (!password || String(password).length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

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

  // Initialize workspace according to chosen starter mode
  let initialWorkspace;
  if (starterMode === 'legacy' && isBrowser()) {
    try {
      const legacy = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) || 'null');
      initialWorkspace = legacy && legacy.salary ? legacy : createInitialData(getToday());
    } catch {
      initialWorkspace = createInitialData(getToday());
    }
  } else if (starterMode === 'blank') {
    initialWorkspace = createBlankData();
  } else {
    initialWorkspace = createInitialData(getToday());
  }

  saveUserWorkspace(id, initialWorkspace);

  const publicUser = {
    id: newUser.id,
    name: newUser.name,
    email: newUser.email,
    isDemo: false,
  };
  saveSession(publicUser, remember);
  return publicUser;
}

export async function authenticateUser({ email, password, remember = true }) {
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail || !password) {
    throw new Error('Please enter both your email and password.');
  }

  const users = getRegisteredUsers();
  const found = users.find((u) => normalizeEmail(u.email) === cleanEmail);
  if (!found) {
    throw new Error('No account found for this email on this device. Create an account or import a Sync Code.');
  }

  const candidateHash = await hashPassword(cleanEmail, password);
  if (candidateHash !== found.passwordHash) {
    throw new Error('Incorrect password. Please try again.');
  }

  const publicUser = {
    id: found.id,
    name: found.name,
    email: found.email,
    isDemo: Boolean(found.isDemo),
  };
  saveSession(publicUser, remember);
  return publicUser;
}

export function signInAsDemo() {
  const demoUser = {
    id: 'usr_demo_workspace',
    name: 'Demo User',
    email: 'demo@nudgy.app',
    isDemo: true,
  };
  if (isBrowser()) {
    const existing = localStorage.getItem(`${WORKSPACE_PREFIX}${demoUser.id}`);
    if (!existing) {
      saveUserWorkspace(demoUser.id, createInitialData(getToday()));
    }
  }
  saveSession(demoUser, true);
  return demoUser;
}

export function getStoredSession() {
  if (!isBrowser()) return null;
  try {
    const sessionRaw =
      sessionStorage.getItem(SESSION_TEMP_KEY) || localStorage.getItem(SESSION_LOCAL_KEY);
    if (!sessionRaw) return null;
    const parsed = JSON.parse(sessionRaw);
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

export function updateUserProfile(userId, updates) {
  if (!isBrowser()) return null;
  const users = getRegisteredUsers();
  let updatedUser = null;
  const nextUsers = users.map((u) => {
    if (u.id === userId) {
      updatedUser = { ...u, name: String(updates.name || u.name).trim() || u.name };
      return updatedUser;
    }
    return u;
  });
  saveRegisteredUsers(nextUsers);

  const currentSession = getStoredSession();
  if (currentSession && currentSession.id === userId) {
    const nextSession = {
      ...currentSession,
      name: String(updates.name || currentSession.name).trim() || currentSession.name,
    };
    const isRemembered = Boolean(localStorage.getItem(SESSION_LOCAL_KEY));
    saveSession(nextSession, isRemembered);
    return nextSession;
  }
  return updatedUser;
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
  saveUserWorkspace(userId, fresh);
  return fresh;
}

export function saveUserWorkspace(userId, workspaceData) {
  if (!isBrowser() || !userId) return;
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

/**
 * Portable Sync Code encoder/decoder so users can sync their account + workspace
 * across computer & phone in one copy-paste!
 */
export function encodeSyncCode(user, workspaceData) {
  const bundle = {
    type: 'nudgy-sync-v2',
    exportedAt: new Date().toISOString(),
    user: {
      name: user?.name || 'My Space',
      email: user?.email || '',
    },
    workspace: workspaceData,
  };
  const json = JSON.stringify(bundle);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `NUDGY2:${btoa(binary)}`;
}

export function decodeSyncCode(codeString) {
  const trimmed = String(codeString || '').trim();
  const rawBase64 = trimmed.startsWith('NUDGY2:') ? trimmed.slice(7) : trimmed;
  try {
    const binary = atob(rawBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    if (!parsed?.workspace?.salary || !Array.isArray(parsed?.workspace?.payments)) {
      throw new Error('Invalid workspace payload');
    }
    return parsed;
  } catch {
    throw new Error('Invalid Sync Code. Copy the full NUDGY2:... code from your other device.');
  }
}
