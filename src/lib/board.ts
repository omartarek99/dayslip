import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import type { Paper, ReceiptData } from '../features/receipt/buildReceipt';
import type { Lang, SecondaryCalendar } from '../types';
import { auth, db } from './sync';

/** A receipt as it looked when it was added to the board. Saved whole, so later edits to
 *  tasks don't rewrite what was shown off. */
export interface BoardReceipt {
  id: string;
  data: ReceiptData;
  lang: Lang;
  paper: Paper;
  name: string;
  showDurations: boolean;
  showRolled: boolean;
  hour12: boolean | null;
  calendar: SecondaryCalendar | null;
  printedAt: number;
  addedAt?: number;
}

export interface Board {
  public: boolean;
  name: string;
}

const uid = () => {
  const u = auth.currentUser?.uid;
  if (!u) throw new Error('signed-out');
  return u;
};

// Firestore: boards/{uid} holds the switch and display name; boards/{uid}/receipts holds the slips.
// Rules: only the owner writes; anyone may read a board that is public.
const receiptsOf = (owner: string) => collection(db, 'boards', owner, 'receipts');

/** One slot per receipt kind and day, so saving today's receipt again updates it. */
export async function pinReceipt(r: Omit<BoardReceipt, 'id' | 'addedAt'>) {
  const owner = uid();
  const id = `${r.data.plan ? 'plan' : r.data.period}-${r.data.to}`;
  await setDoc(doc(db, 'boards', owner), { updatedAt: serverTimestamp() }, { merge: true });
  // JSON round trip drops undefined fields, which Firestore refuses
  await setDoc(doc(receiptsOf(owner), id), {
    ...JSON.parse(JSON.stringify(r)),
    id,
    addedAt: Date.now(),
  });
}

export const unpinReceipt = (id: string) => deleteDoc(doc(receiptsOf(uid()), id));

export const setBoard = (b: Board) =>
  setDoc(doc(db, 'boards', uid()), { ...b, updatedAt: serverTimestamp() }, { merge: true });

/** Anyone's board: their own always, someone else's only when they made it public. */
export async function loadBoard(
  owner: string,
): Promise<{ board: Board; receipts: BoardReceipt[] }> {
  const snap = await getDoc(doc(db, 'boards', owner));
  const board = { public: false, name: '', ...(snap.data() as Partial<Board> | undefined) };
  const list = await getDocs(query(receiptsOf(owner), orderBy('addedAt', 'desc')));
  return { board, receipts: list.docs.map((d) => d.data() as BoardReceipt) };
}
