import { auth, authPersistenceReady, db } from '../firebase/config';
import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  onIdTokenChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'mohamed.m.alhasaneen@gmail.com';
const LEGACY_ADMIN_STORAGE_KEY = 'almekawy_is_admin';

export type AdminAuthReason =
  | 'loading'
  | 'ok'
  | 'unauthenticated'
  | 'unverified_email'
  | 'unauthorized_account'
  | 'session_expired';

export interface AdminAuthState {
  authReady: boolean;
  user: User | null;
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

let currentState: AdminAuthState = {
  authReady: false,
  user: auth.currentUser,
  isAdmin: false,
  reason: 'loading',
};

let authInitialized = false;
let resolveFirstAuthReady: (() => void) | null = null;
const firstAuthReadyPromise = new Promise<void>((resolve) => {
  resolveFirstAuthReady = resolve;
});

function clearLegacyAdminFlag() {
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.removeItem(LEGACY_ADMIN_STORAGE_KEY);
    } catch {
      // Ignore storage access restrictions
    }
  }
}

function setAuthState(next: AdminAuthState) {
  currentState = next;
  stateListeners.forEach((listener) => listener(next));
}

function isBootstrappedAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL);
}

async function verifyUserAdminRecord(user: User): Promise<{ authorized: boolean; reason: AdminAuthReason; errorMessage?: string }> {
  if (!user.emailVerified) {
    return {
      authorized: false,
      reason: 'unverified_email',
      errorMessage: 'البريد الإلكتروني المرتبط بهذا الحساب غير مؤكد. يرجى استخدام حساب موثق.',
    };
  }

  if (isBootstrappedAdminEmail(user.email)) {
    // Ensure admin directory doc exists for auditability (best-effort; bootstrapped email is already trusted in rules)
    try {
      const adminDocRef = doc(db, 'admins', user.uid);
      const snap = await getDoc(adminDocRef);
      if (!snap.exists()) {
        const now = new Date().toISOString();
        await setDoc(adminDocRef, {
          uid: user.uid,
          email: user.email || BOOTSTRAPPED_ADMIN_EMAIL,
          displayName: user.displayName || 'Al-Mekawy Admin',
          role: 'admin',
          active: true,
          createdAt: now,
          updatedAt: now,
        });
      }
    } catch (err) {
      console.warn('Admin doc bootstrap notice:', err);
    }
    return { authorized: true, reason: 'ok' };
  }

  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    if (
      adminSnap.exists() &&
      adminSnap.data()?.active === true &&
      adminSnap.data()?.role === 'admin'
    ) {
      return { authorized: true, reason: 'ok' };
    }
  } catch (err) {
    console.warn('Failed checking /admins/{uid} record:', err);
  }

  return {
    authorized: false,
    reason: 'unauthorized_account',
    errorMessage: `الحساب (${user.email || user.uid}) غير مصرح له بإدارة المعرض. يرجى تسجيل الدخول بحساب المطور المصرح له (${BOOTSTRAPPED_ADMIN_EMAIL}).`,
  };
}

function ensureAuthListenerStarted() {
  if (authInitialized || typeof window === 'undefined') return;
  authInitialized = true;
  clearLegacyAdminFlag();

  let evaluationCounter = 0;

  const evaluateUser = async (user: User | null) => {
    const token = ++evaluationCounter;
    await authPersistenceReady;

    if (!user) {
      if (token !== evaluationCounter) return;
      const wasPreviouslyAdmin = currentState.isAdmin;
      setAuthState({
        authReady: true,
        user: null,
        isAdmin: false,
        reason: wasPreviouslyAdmin ? 'session_expired' : 'unauthenticated',
        errorMessage: wasPreviouslyAdmin
          ? 'انتهت جلسة تسجيل الدخول أو تم تسجيل الخروج. يرجى تسجيل الدخول مجدداً.'
          : undefined,
      });
      if (resolveFirstAuthReady) {
        resolveFirstAuthReady();
        resolveFirstAuthReady = null;
      }
      return;
    }

    const check = await verifyUserAdminRecord(user);
    if (token !== evaluationCounter) return;

    setAuthState({
      authReady: true,
      user,
      isAdmin: check.authorized,
      reason: check.reason,
      errorMessage: check.errorMessage,
    });

    if (resolveFirstAuthReady) {
      resolveFirstAuthReady();
      resolveFirstAuthReady = null;
    }
  };

  onAuthStateChanged(auth, (user) => {
    void evaluateUser(user);
  });

  onIdTokenChanged(auth, (user) => {
    if (!user && currentState.authReady && currentState.isAdmin) {
      setAuthState({
        authReady: true,
        user: null,
        isAdmin: false,
        reason: 'session_expired',
        errorMessage: 'انتهت جلسة تسجيل الدخول. يرجى تسجيل الدخول مجدداً للمتابعة.',
      });
    }
  });
}

ensureAuthListenerStarted();

export function getAuthState(): AdminAuthState {
  return currentState;
}

export function getIsAdmin(): boolean {
  return currentState.authReady && currentState.isAdmin && Boolean(auth.currentUser);
}

export function subscribeAdminAuthState(listener: StateListener): () => void {
  ensureAuthListenerStarted();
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
 * Waits for Firebase Auth state restoration, verifies active authenticated session,
 * validates the ID token, and enforces authorized admin privileges BEFORE any write.
 */
export async function ensureAuthenticatedAdmin(): Promise<User> {
  ensureAuthListenerStarted();
  await authPersistenceReady;
  if (!currentState.authReady) {
    await Promise.race([
      firstAuthReadyPromise,
      new Promise<void>((resolve) => setTimeout(resolve, 4000)),
    ]);
  }

  const user = auth.currentUser;
  if (!user) {
    const wasExpired = currentState.reason === 'session_expired';
    throw new AuthGuardError(
      wasExpired ? 'session_expired' : 'unauthenticated',
      wasExpired
        ? 'انتهت جلسة تسجيل الدخول. يرجى تسجيل الدخول مجدداً ثم إعادة المحاولة.'
        : 'يجب تسجيل الدخول بحساب المطور المصرح له قبل تنفيذ هذه العملية.'
    );
  }

  try {
    await user.getIdToken(false);
  } catch (err: any) {
    const code = err?.code || '';
    if (
      code === 'auth/user-token-expired' ||
      code === 'auth/invalid-user-token' ||
      code === 'auth/user-disabled' ||
      code === 'auth/requires-recent-login'
    ) {
      await logoutAdmin('session_expired');
      throw new AuthGuardError(
        'session_expired',
        'انتهت صلاحية جلسة المصادقة. يرجى تسجيل الدخول مجدداً ثم إعادة المحاولة.'
      );
    }
    throw new AuthGuardError(
      'session_expired',
      'تعذر التحقق من جلسة المصادقة الحالية. يرجى إعادة تسجيل الدخول.'
    );
  }

  const check = await verifyUserAdminRecord(user);
  if (!check.authorized) {
    throw new AuthGuardError(
      check.reason,
      check.errorMessage || 'هذا الحساب غير مصرح له بتنفيذ عمليات التعديل أو الرفع.'
    );
  }

  return user;
}

/**
 * Real Firebase Authentication sign-in using Google Sign-In popup with persistent session.
 */
export async function loginAdminWithGoogle(): Promise<User> {
  await authPersistenceReady;

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  try {
    const result = await signInWithPopup(auth, provider);
    const user = result.user;
    const check = await verifyUserAdminRecord(user);

    if (!check.authorized) {
      await signOut(auth).catch(() => undefined);
      setAuthState({
        authReady: true,
        user: null,
        isAdmin: false,
        reason: check.reason,
        errorMessage: check.errorMessage,
      });
      throw new AuthGuardError(
        check.reason,
        check.errorMessage || 'الحساب المسجل غير مصرح له بالوصول إلى لوحة المطور.'
      );
    }

    setAuthState({
      authReady: true,
      user,
      isAdmin: true,
      reason: 'ok',
    });

    return user;
  } catch (err: any) {
    if (err instanceof AuthGuardError) {
      throw err;
    }

    const code = err?.code || '';
    let message = 'تعذر تسجيل الدخول عبر Google. يرجى المحاولة مرة أخرى.';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      message = 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.';
    } else if (code === 'auth/popup-blocked') {
      message = 'المتصفح حظر نافذة تسجيل الدخول المنبثقة. يرجى السماح بالنوافذ المنبثقة لهذا الموقع ثم المحاولة مجدداً.';
    } else if (code === 'auth/unauthorized-domain') {
      message = 'هذا النطاق غير مضاف في قائمة النطاقات المصرح بها في Firebase Authentication.';
    } else if (code === 'auth/network-request-failed') {
      message = 'تعذر الاتصال بخدمة المصادقة. تأكد من اتصالك بالإنترنت ثم أعد المحاولة.';
    } else if (err?.message) {
      message = `فشل تسجيل الدخول: ${err.message}`;
    }

    throw new Error(message);
  }
}

export async function logoutAdmin(reason: AdminAuthReason = 'unauthenticated'): Promise<void> {
  clearLegacyAdminFlag();
  try {
    await signOut(auth);
  } catch (err) {
    console.warn('Sign out notice:', err);
  }
  setAuthState({
    authReady: true,
    user: null,
    isAdmin: false,
    reason,
    errorMessage:
      reason === 'session_expired'
        ? 'انتهت جلسة تسجيل الدخول. يرجى تسجيل الدخول مجدداً.'
        : undefined,
  });
}
