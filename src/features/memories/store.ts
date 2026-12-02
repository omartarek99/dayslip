import { create } from 'zustand';
import { uid } from '../../store';
import type { ISODate } from '../../types';

/** A photo kept for a day. Photos live in this browser's IndexedDB, not in the account:
 *  ponytail: the Firestore document caps at 1 MB, so syncing photos needs Firebase Storage. */
export interface Memory {
  id: string;
  date: ISODate;
  caption: string;
  blob: Blob;
  createdAt: number;
}

const DB = 'dayslip-memories';
const STORE = 'memories';

function db() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) {
  const d = await db();
  return new Promise<T>((resolve, reject) => {
    const req = fn(d.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Phone photos are 3–12 MB; a slip needs 1600 px at most. Re-encoding also drops location data. */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), 'image/jpeg', 0.85),
  );
}

interface State {
  items: (Memory & { url: string })[];
  loaded: boolean;
  load: () => Promise<void>;
  add: (files: File[], date: ISODate) => Promise<{ added: number; failed: number }>;
  setCaption: (id: string, caption: string) => void;
  remove: (id: string) => Promise<void>;
}

const withUrl = (m: Memory) => ({ ...m, url: URL.createObjectURL(m.blob) });

export const useMemories = create<State>((set, get) => ({
  items: [],
  loaded: false,
  load: async () => {
    if (get().loaded) return;
    const all = await run<Memory[]>('readonly', (s) => s.getAll()).catch(() => []);
    set({ items: all.map(withUrl), loaded: true });
  },
  add: async (files, date) => {
    let added = 0;
    let failed = 0;
    for (const file of files) {
      try {
        const m: Memory = {
          id: uid(),
          date,
          caption: '',
          blob: await shrink(file),
          createdAt: Date.now(),
        };
        await run('readwrite', (s) => s.put(m));
        set((st) => ({ items: [...st.items, withUrl(m)] }));
        added++;
      } catch {
        failed++;
      }
    }
    return { added, failed };
  },
  setCaption: (id, caption) => {
    const m = get().items.find((x) => x.id === id);
    if (!m) return;
    set((st) => ({ items: st.items.map((x) => (x.id === id ? { ...x, caption } : x)) }));
    const stored: Memory = {
      id: m.id,
      date: m.date,
      caption,
      blob: m.blob,
      createdAt: m.createdAt,
    };
    void run('readwrite', (s) => s.put(stored));
  },
  remove: async (id) => {
    await run('readwrite', (s) => s.delete(id));
    const m = get().items.find((x) => x.id === id);
    if (m) URL.revokeObjectURL(m.url);
    set((st) => ({ items: st.items.filter((x) => x.id !== id) }));
  },
}));
