import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, Timestamp, type Firestore } from 'firebase-admin/firestore';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

/**
 * Server-side Firebase Admin Firestore instance using Application Default Credentials (ADC).
 * Never stores, loads, or commits a service account key file.
 *
 * Targets the explicit named database declared in firebase-applet-config.json when it is not "(default)".
 * Server code bypasses firestore.rules, so every caller route MUST authenticate & authorize first.
 */
const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });

const databaseId = (firebaseConfig.firestoreDatabaseId || '').trim();

export const adminDb: Firestore =
  databaseId && databaseId !== '(default)'
    ? getFirestore(adminApp, databaseId)
    : getFirestore(adminApp);

export { FieldValue, Timestamp };

export function isFirestorePermissionDenied(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: unknown }).code;
  if (code === 7 || code === 'permission-denied' || code === 'PERMISSION_DENIED') return true;
  const msg = err instanceof Error ? err.message : String(err);
  const upper = msg.toUpperCase();
  return (
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('MISSING OR INSUFFICIENT PERMISSIONS') ||
    upper.includes('COULD NOT LOAD THE DEFAULT CREDENTIALS') ||
    upper.includes('UNAUTHENTICATED')
  );
}
