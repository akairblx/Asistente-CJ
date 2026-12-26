import type { StoredAccount, UserProfile, WorkspaceState } from '../types/legal';

const ACCOUNTS_KEY = 'asistentecj_accounts_v1';
const SESSION_KEY = 'asistentecj_session_v1';
const WORKSPACE_PREFIX = 'asistentecj_workspace_v1_';

// In-memory fallback when iframe / privacy mode blocks localStorage
const memoryStore = new Map<string, string>();
let usingMemoryFallback = false;

function readKey(key: string): string | null {
  try {
    const value = window.localStorage.getItem(key);
    if (value !== null) return value;
    return memoryStore.get(key) ?? null;
  } catch {
    usingMemoryFallback = true;
    return memoryStore.get(key) ?? null;
  }
}

function writeKey(key: string, value: string): void {
  memoryStore.set(key, value);
  try {
    window.localStorage.setItem(key, value);
  } catch {
    usingMemoryFallback = true;
  }
}

function removeKey(key: string): void {
  memoryStore.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch {
    usingMemoryFallback = true;
  }
}

export function isUsingMemoryFallback(): boolean {
  try {
    const probe = '__cj_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return usingMemoryFallback;
  } catch {
    return true;
  }
}

export function generateSalt(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/**
 * Computes a salted SHA-256 hash using Web Crypto when available,
 * with a deterministic fallback for restricted contexts.
 */
export async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}::asistentecj::${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    const encoded = new TextEncoder().encode(input);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback deterministic mixing (non-cryptographic environments only)
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function loadAccounts(): StoredAccount[] {
  const raw = readKey(ACCOUNTS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredAccount[]) : [];
  } catch {
    return [];
  }
}

function saveAccounts(accounts: StoredAccount[]): void {
  writeKey(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export async function registerAccount(params: {
  fullName: string;
  email: string;
  inpre?: string;
  primaryArea: string;
  password: string;
}): Promise<{ ok: true; profile: UserProfile } | { ok: false; error: string }> {
  const email = params.email.trim().toLowerCase();
  const fullName = params.fullName.trim();
  if (!fullName) return { ok: false, error: 'Ingresa tu nombre completo.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Ingresa un correo electrónico válido.' };
  }
  if (params.password.length < 6) {
    return { ok: false, error: 'La contraseña debe tener al menos 6 caracteres.' };
  }

  const accounts = loadAccounts();
  if (accounts.some((acc) => acc.email.toLowerCase() === email)) {
    return { ok: false, error: 'Ya existe una cuenta registrada con este correo en este equipo.' };
  }

  const passwordSalt = generateSalt();
  const passwordHash = await hashPassword(params.password, passwordSalt);

  const account: StoredAccount = {
    id: `usr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    fullName,
    email,
    inpre: params.inpre?.trim() || undefined,
    primaryArea: params.primaryArea || 'Civil y Procesal Civil',
    createdAt: new Date().toISOString(),
    passwordSalt,
    passwordHash,
  };

  saveAccounts([...accounts, account]);
  const { passwordSalt: _s, passwordHash: _h, ...profile } = account;
  return { ok: true, profile };
}

export async function authenticateAccount(
  emailInput: string,
  password: string
): Promise<{ ok: true; profile: UserProfile } | { ok: false; error: string }> {
  const email = emailInput.trim().toLowerCase();
  const accounts = loadAccounts();
  const match = accounts.find((acc) => acc.email.toLowerCase() === email);
  if (!match) {
    return { ok: false, error: 'No encontramos una cuenta con ese correo en este equipo.' };
  }

  const candidateHash = await hashPassword(password, match.passwordSalt);
  if (candidateHash !== match.passwordHash) {
    return { ok: false, error: 'La contraseña ingresada es incorrecta.' };
  }

  const { passwordSalt: _s, passwordHash: _h, ...profile } = match;
  return { ok: true, profile };
}

export function getDemoProfile(): UserProfile {
  return {
    id: 'demo_venezuela',
    fullName: 'Abg. Mariana Villalobos',
    email: 'demo@asistentecj.ve',
    inpre: 'INPRE 248.912',
    primaryArea: 'Civil y Procesal Civil',
    createdAt: '2026-12-01T10:00:00.000Z',
    isDemo: true,
  };
}

export function saveSession(profile: UserProfile, remember: boolean): void {
  if (remember) {
    writeKey(SESSION_KEY, JSON.stringify(profile));
  } else {
    removeKey(SESSION_KEY);
    memoryStore.set(SESSION_KEY, JSON.stringify(profile));
  }
}

export function loadPersistedSession(): UserProfile | null {
  const raw = readKey(SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as UserProfile;
    if (parsed && typeof parsed.id === 'string' && typeof parsed.fullName === 'string') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  removeKey(SESSION_KEY);
}

export function loadUserWorkspace(userId: string): WorkspaceState | null {
  const raw = readKey(`${WORKSPACE_PREFIX}${userId}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as WorkspaceState;
  } catch {
    return null;
  }
}

export function saveUserWorkspace(userId: string, state: WorkspaceState): void {
  writeKey(`${WORKSPACE_PREFIX}${userId}`, JSON.stringify(state));
}

export function deleteLocalAccount(userId: string): void {
  const accounts = loadAccounts().filter((acc) => acc.id !== userId);
  saveAccounts(accounts);
  removeKey(`${WORKSPACE_PREFIX}${userId}`);
}
