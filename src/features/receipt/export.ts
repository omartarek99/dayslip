import { toBlob } from 'html-to-image';
import { downloadBlob } from '../../lib/storage';

export type PrintSize = 'a4' | 'letter' | 'roll';

/** PNG at 3× for sharp story images. Fonts must be loaded first or Arabic falls back unjoined. */
export async function receiptPng(node: HTMLElement) {
  await document.fonts.ready;
  const opts = { pixelRatio: 3, cacheBust: false };
  // ponytail: Safari drops web fonts on the first capture; a throwaway pass warms its cache.
  await toBlob(node, opts);
  const blob = await toBlob(node, opts);
  if (!blob) throw new Error('No image');
  return blob;
}

/** Native share sheet with the image where the browser supports files, otherwise a download. */
export async function shareOrDownload(blob: Blob, name: string, title: string) {
  const file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return 'shared' as const;
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return 'cancelled' as const;
    }
  }
  downloadBlob(blob, name);
  return 'saved' as const;
}

/** Print only the receipt. The page size can't be set from CSS at runtime, so it is injected here. */
export function printReceipt(size: PrintSize, receipt: HTMLElement) {
  // An 80 mm roll is as long as the receipt: its height in mm plus a little feed.
  const rollMm = Math.ceil((receipt.getBoundingClientRect().height * 25.4) / 96) + 12;
  const page = size === 'a4' ? 'A4' : size === 'letter' ? 'letter' : `80mm ${rollMm}mm`;
  const style = document.createElement('style');
  style.textContent = `@page { size: ${page}; margin: ${size === 'roll' ? '0' : '15mm'}; }`;
  document.head.append(style);
  document.documentElement.dataset.printSize = size;
  window.addEventListener(
    'afterprint',
    () => {
      style.remove();
      delete document.documentElement.dataset.printSize;
    },
    { once: true },
  );
  window.print();
}
