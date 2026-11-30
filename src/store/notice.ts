import { create } from 'zustand';

/** One short status line ("Receipt saved"), read out by screen readers. */
export const useNotice = create<{ text: string; key: number }>(() => ({ text: '', key: 0 }));
export const notify = (text: string) => useNotice.setState((s) => ({ text, key: s.key + 1 }));
