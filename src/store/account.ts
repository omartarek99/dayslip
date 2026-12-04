import { create } from 'zustand';

/** Who is signed in and whether their data reached Firestore. Kept apart from lib/sync
 *  so screens can read it without loading the Firebase SDK. */
export const useAccount = create<{
  user: { uid: string; name: string; email: string; photo: string } | null;
  status: 'idle' | 'syncing' | 'synced' | 'error';
}>(() => ({ user: null, status: 'idle' }));

export const firebaseConfigured = Boolean(
  import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID,
);
