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
import type { ShowStyle } from '../features/memories/Showcase';
import type { ISODate, Lang, SecondaryCalendar } from '../types';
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

/** A day's photos shown off in the animation the owner picked. The photos are small JPEGs inside
 *  the document itself. ponytail: Firestore caps a document at 1 MB, so a day holds ~12 photos;
 *  move them to Firebase Storage (Blaze plan) if people want more. */
export interface BoardMemories {
  id: ISODate;
  date: ISODate;
  style: ShowStyle;
  photos: { src: string; caption: string }[];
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

// Firestore: boards/{uid} holds the switch and display name; boards/{uid}/receipts holds the slips
// and boards/{uid}/memories the photo days.
// Rules: only the owner writes; anyone may read a board that is public.
const receiptsOf = (owner: string) => collection(db, 'boards', owner, 'receipts');
const memoriesOf = (owner: string) => collection(db, 'boards', owner, 'memories');
const touch = (owner: string) =>
  setDoc(doc(db, 'boards', owner), { updatedAt: serverTimestamp() }, { merge: true });

/** One slot per receipt kind and day, so saving today's receipt again updates it. */
export async function pinReceipt(r: Omit<BoardReceipt, 'id' | 'addedAt'>) {
  const owner = uid();
  const id = `${r.data.plan ? 'plan' : r.data.period}-${r.data.to}`;
  await touch(owner);
  // JSON round trip drops undefined fields, which Firestore refuses
  await setDoc(doc(receiptsOf(owner), id), {
    ...JSON.parse(JSON.stringify(r)),
    id,
    addedAt: Date.now(),
  });
}

export const unpinReceipt = (id: string) => deleteDoc(doc(receiptsOf(uid()), id));

/** 640 px JPEG as a data URL: about 40–80 KB, small enough for a dozen in one document. */
async function small(blob: Blob) {
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, 640 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL('image/jpeg', 0.72);
}

/** Puts a day's photos on the board (replacing that day if it was there). Returns how many fit. */
export async function pinMemories(
  date: ISODate,
  style: ShowStyle,
  photos: { blob: Blob; caption: string }[],
) {
  const owner = uid();
  const out: BoardMemories['photos'] = [];
  let bytes = 0;
  for (const p of photos) {
    const src = await small(p.blob);
    if (bytes + src.length > 900_000) break;
    bytes += src.length;
    out.push({ src, caption: p.caption });
  }
  await touch(owner);
  await setDoc(doc(memoriesOf(owner), date), {
    id: date,
    date,
    style,
    photos: out,
    addedAt: Date.now(),
  });
  return out.length;
}

export const unpinMemories = (date: ISODate) => deleteDoc(doc(memoriesOf(uid()), date));

export const setBoard = (b: Board) =>
  setDoc(doc(db, 'boards', uid()), { ...b, updatedAt: serverTimestamp() }, { merge: true });

/** Anyone's board: their own always, someone else's only when they made it public. */
export async function loadBoard(
  owner: string,
): Promise<{ board: Board; receipts: BoardReceipt[]; memories: BoardMemories[] }> {
  const snap = await getDoc(doc(db, 'boards', owner));
  const board = { public: false, name: '', ...(snap.data() as Partial<Board> | undefined) };
  const [list, mems] = await Promise.all([
    getDocs(query(receiptsOf(owner), orderBy('addedAt', 'desc'))),
    getDocs(query(memoriesOf(owner), orderBy('addedAt', 'desc'))),
  ]);
  return {
    board,
    receipts: list.docs.map((d) => d.data() as BoardReceipt),
    memories: mems.docs.map((d) => d.data() as BoardMemories),
  };
}
