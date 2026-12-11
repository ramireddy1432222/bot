/**
 * Web version of api-download.ts. A link answer (JSON `{ url }`) opens in a
 * new tab; a file is saved as a browser download ('save') or opened in a new
 * tab ('open', e.g. a PDF preview).
 */
import { api } from './api';
import type { DownloadedFile, DownloadMode } from './api-download';

export type { DownloadedFile, DownloadMode } from './api-download';

/** Save `blob` as a download named `fileName`. */
export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName || 'download';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Give the browser a moment to start the download before freeing the file.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function fetchDownload(path: string, _fileName: string): Promise<DownloadedFile> {
  const { data: blob } = await api.request<Blob>({ method: 'get', url: path, responseType: 'blob' });
  if (/json/i.test(blob.type || '')) {
    const link = JSON.parse(await blob.text()) as { url: string };
    return { uri: link.url, link: true };
  }
  return { uri: URL.createObjectURL(blob), link: false, mimeType: blob.type || undefined };
}

export async function openDownloaded(file: DownloadedFile, fileName: string, mode: DownloadMode = 'save'): Promise<void> {
  if (file.link || mode === 'open') {
    window.open(file.uri, '_blank', 'noopener,noreferrer');
    return;
  }
  const a = document.createElement('a');
  a.href = file.uri;
  a.download = fileName || 'download';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export async function openOrSaveDownload(path: string, fileName: string, mode: DownloadMode = 'save'): Promise<void> {
  const { data: blob } = await api.request<Blob>({ method: 'get', url: path, responseType: 'blob' });
  if (/json/i.test(blob.type || '')) {
    const link = JSON.parse(await blob.text()) as { url: string };
    window.open(link.url, '_blank', 'noopener,noreferrer');
    return;
  }
  if (mode === 'open') {
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return;
  }
  saveBlob(blob, fileName);
}
