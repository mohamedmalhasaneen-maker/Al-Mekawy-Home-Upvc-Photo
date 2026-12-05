const ADMIN_PASSCODE = '662006';
const ADMIN_SESSION_KEY = 'almekawy_admin_session';

export type AdminAuthReason =
  | 'loading'
  | 'ok'
  | 'unauthenticated'
  | 'session_expired';

export interface AdminUserSummary {
  uid: string;
  email: string | null;
}

export interface AdminAuthState {
  authReady: boolean;
  user: AdminUserSummary | null;
  isAdmin: boolean;
  reason: AdminAuthReason;
  errorMessage?: string;
}

export class AuthGuardError extends Error {
  public readonly code: AdminAuthReason;
  public readonly userMessage: string;

  constructor(code: AdminAuthReason, userMessage: string) {
    super(userMessage);
    this.name = 'AuthGuardError';
    this.code = code;
    this.userMessage = userMessage;
  }
}

type StateListener = (state: AdminAuthState) => void;
const stateListeners = new Set<StateListener>();

function readStoredSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      localStorage.getItem(ADMIN_SESSION_KEY) === 'true' ||
      sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true'
    );
  } catch {
    return false;
  }
}

function writeStoredSession(active: boolean) {
  if (typeof window === 'undefined') return;
  try {
    if (active) {
      localStorage.setItem(ADMIN_SESSION_KEY, 'true');
      sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
    } else {
      localStorage.removeItem(ADMIN_SESSION_KEY);
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
      sessionStorage.removeItem('almekawy_is_admin');
    }
  } catch {
    // Ignore storage access restrictions
  }
}

function buildState(isAdmin: boolean, reason?: AdminAuthReason): AdminAuthState {
  return {
    authReady: true,
    user: isAdmin ? { uid: 'admin_passcode', email: null } : null,
    isAdmin,
    reason: reason ?? (isAdmin ? 'ok' : 'unauthenticated'),
  };
}

let currentState: AdminAuthState = buildState(readStoredSession());
let listenerAttached = false;

function setAuthState(next: AdminAuthState) {
  currentState = next;
  stateListeners.forEach((listener) => listener(next));
}

function ensureStorageListener() {
  if (listenerAttached || typeof window === 'undefined') return;
  listenerAttached = true;

  window.addEventListener('storage', (event) => {
    if (event.key === ADMIN_SESSION_KEY) {
      const nextActive = event.newValue === 'true';
      setAuthState(buildState(nextActive, nextActive ? 'ok' : 'unauthenticated'));
    }
  });
}

ensureStorageListener();

export function getAuthState(): AdminAuthState {
  return currentState;
}

export function getIsAdmin(): boolean {
  return currentState.isAdmin;
}

export function subscribeAdminAuthState(listener: StateListener): () => void {
  ensureStorageListener();
  stateListeners.add(listener);
  listener(currentState);
  return () => {
    stateListeners.delete(listener);
  };
}

export function subscribeAdminAuth(listener: (isAdmin: boolean) => void): () => void {
  return subscribeAdminAuthState((state) => {
    listener(state.isAdmin);
  });
}

/**
 * Verifies active passcode session before any upload/edit/delete operation.
 */
export async function ensureAuthenticatedAdmin(): Promise<AdminUserSummary> {
  const isActive = readStoredSession() && currentState.isAdmin;
  if (!isActive || !currentState.user) {
    throw new AuthGuardError(
      'unauthenticated',
      'يجب إدخال رمز الدخول الصحيح قبل تنفيذ هذه العملية.'
    );
  }
  return currentState.user;
}

/**
 * Authenticates developer access using ONLY the passcode '662006'.
 */
export async function loginAdmin(passcode: string): Promise<AdminUserSummary> {
  const cleanCode = passcode.trim();
  if (!cleanCode) {
    throw new AuthGuardError('unauthenticated', 'يرجى إدخال رمز الدخول.');
  }

  if (cleanCode !== ADMIN_PASSCODE) {
    throw new AuthGuardError('unauthenticated', 'رمز الدخول غير صحيح. يرجى المحاولة مجدداً.');
  }

  writeStoredSession(true);
  const nextState = buildState(true, 'ok');
  setAuthState(nextState);
  return nextState.user!;
}

export async function logoutAdmin(reason: AdminAuthReason = 'unauthenticated'): Promise<void> {
  writeStoredSession(false);
  setAuthState(buildState(false, reason));
}
