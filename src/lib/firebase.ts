import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  Firestore,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined)?.trim() || '',
  authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined)?.trim() || '',
  projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim() || '',
  storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined)?.trim() || '',
  messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined)?.trim() || '',
  appId: (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined)?.trim() || '',
};

export const RESTAURANT_ID =
  (import.meta.env.VITE_FIREBASE_RESTAURANT_ID as string | undefined)?.trim() ||
  'deccan-courtyard';

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey);

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;
let initError: string | null = null;

if (isFirebaseConfigured) {
  try {
    appInstance = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    authInstance = getAuth(appInstance);

    // Enable multi-tab IndexedDB offline persistence so waiters and billing keep working offline
    try {
      dbInstance = initializeFirestore(appInstance, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch {
      // Fallback if Firestore instance was already initialized in this tab
      dbInstance = getFirestore(appInstance);
    }
  } catch (err) {
    initError = err instanceof Error ? err.message : 'Failed to initialize Firebase';
    appInstance = null;
    dbInstance = null;
    authInstance = null;
    console.warn('[Firebase] Initialization failed, falling back to local demo mode:', initError);
  }
}

export const app: FirebaseApp | null = appInstance;
export const db: Firestore | null = dbInstance;
export const auth: Auth | null = authInstance;
export const isFirebaseEnabled: boolean = Boolean(appInstance && dbInstance && authInstance);
export const firebaseInitError: string | null = initError;
export const firebaseProjectId: string = firebaseConfig.projectId;

export type FirestoreOperation = 'get' | 'list' | 'create' | 'update' | 'delete' | 'write' | 'transaction';

export function isPermissionDeniedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const maybe = error as { code?: string; message?: string };
  return (
    maybe.code === 'permission-denied' ||
    maybe.code === 'unauthenticated' ||
    (typeof maybe.message === 'string' &&
      /missing or insufficient permissions|permission[- ]denied/i.test(maybe.message))
  );
}

export function logFirestoreError(
  error: unknown,
  operation: FirestoreOperation,
  path: string
): string {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[Firestore ${operation}] ${path}:`, message, error);
  return message;
}
