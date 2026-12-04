import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { doc, getFirestore, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { exportData, useStore } from '../store';
import { useAccount } from '../store/account';
import type { Task } from '../types';

// Loaded only when Firebase is configured (see App.tsx), so the SDK stays out of the first download.
const app = initializeApp({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
});
export const auth = getAuth(app);
export const db = getFirestore(app);
/** Tells this tab's own writes apart from another device's */
const device = crypto.randomUUID();

export const signIn = async () => {
  await signInWithPopup(auth, new GoogleAuthProvider());
};
export const signOut = () => firebaseSignOut(auth);

/** First sign-in on a device: keep every task from both sides (this device wins on the same task)
 *  and keep this device's settings. */
function merge(remoteJson: string, localJson: string) {
  const remote = JSON.parse(remoteJson) as { tasks: Task[]; firstDay?: string };
  const local = JSON.parse(localJson) as { tasks: Task[]; firstDay: string };
  const ids = new Set(local.tasks.map((t) => t.id));
  return JSON.stringify({
    ...local,
    tasks: [...local.tasks, ...remote.tasks.filter((t) => !ids.has(t.id))],
    firstDay:
      remote.firstDay && remote.firstDay < local.firstDay ? remote.firstDay : local.firstDay,
  });
}

let started = false;
let stop: (() => void)[] = [];

/** One document per person: users/{uid} holds the same JSON as "Save a backup".
 *  ponytail: last write wins for the whole document; merge per task if two devices edit at once. */
export function startSync() {
  if (started) return;
  started = true;
  onAuthStateChanged(auth, (user) => {
    stop.forEach((f) => f());
    stop = [];
    if (!user) {
      useAccount.setState({ user: null, status: 'idle' });
      return;
    }
    useAccount.setState({
      user: {
        uid: user.uid,
        name: user.displayName ?? '',
        email: user.email ?? '',
        photo: user.photoURL ?? '',
      },
      status: 'syncing',
    });

    const ref = doc(db, 'users', user.uid);
    // Who uses Dayslip: profile and last visit on the person's own document (only they can read it)
    const profile = {
      profile: {
        name: user.displayName ?? '',
        email: user.email ?? '',
        photo: user.photoURL ?? '',
      },
      lastSeenAt: serverTimestamp(),
    };
    let first = true;
    let applying = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const apply = (json: string) => {
      applying = true;
      useStore.getState().importData(json);
      applying = false;
    };
    const upload = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        useAccount.setState({ status: 'syncing' });
        setDoc(ref, { data: exportData(), device, updatedAt: Date.now() }, { merge: true })
          .then(() => useAccount.setState({ status: 'synced' }))
          .catch(() => useAccount.setState({ status: 'error' }));
      }, 800);
    };

    stop.push(
      onSnapshot(
        ref,
        (snap) => {
          const remote = snap.data() as
            { data?: string; device?: string; createdAt?: unknown } | undefined;
          if (first) {
            first = false;
            void setDoc(
              ref,
              remote?.createdAt ? profile : { ...profile, createdAt: serverTimestamp() },
              { merge: true },
            );
            if (remote?.data) apply(merge(remote.data, exportData()));
            upload();
          } else if (remote?.data && remote.device !== device) {
            apply(remote.data);
            useAccount.setState({ status: 'synced' });
          }
        },
        () => useAccount.setState({ status: 'error' }),
      ),
      useStore.subscribe(() => {
        if (!applying) upload();
      }),
      () => clearTimeout(timer),
    );
  });
}
