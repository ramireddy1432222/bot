/**
 * Downloads from the API on iOS / Android (web: api-download.web.ts).
 *
 * A download endpoint answers either with a short-lived link (JSON `{ url }`,
 * for files in the tenant's bucket) or with the file itself (bundled files,
 * like the BotsPlanet default). The link opens in the in-app browser; the file
 * is saved to the cache and handed to the share sheet, where it can be opened,
 * saved to Files / Drive or sent on.
 */
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';

import { apiHeaders, apiUrl, ApiRequestError } from './api';

/** 'save' keeps the file; 'open' is for looking at it (a preview). Phones treat both the same. */
export type DownloadMode = 'save' | 'open';

/** Bigger than any link answer: a file this size is never read as JSON. */
const LINK_MAX_BYTES = 16 * 1024;

const safeFileName = (name: string) => name.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'download';

/** The `{ url }` link the server answered with, or null when the file is the real thing. */
async function linkIn(file: File): Promise<string | null> {
  if (file.size > LINK_MAX_BYTES) return null;
  try {
    const parsed: unknown = JSON.parse(await file.text());
    if (parsed && typeof parsed === 'object' && typeof (parsed as { url?: unknown }).url === 'string') {
      return (parsed as { url: string }).url;
    }
  } catch {
    // Not JSON: the file itself.
  }
  return null;
}

export type DownloadedFile = { uri: string; link: boolean; mimeType?: string };

export async function fetchDownload(path: string, fileName: string): Promise<DownloadedFile> {
  const url = apiUrl(path);
  const target = new File(Paths.cache, safeFileName(fileName));
  let file: File;
  try {
    file = await File.downloadFileAsync(url, target, { headers: apiHeaders(), idempotent: true });
  } catch (err) {
    console.error(err);
    throw new ApiRequestError("Couldn't download the file. Check your connection and try again.");
  }
  const link = await linkIn(file);
  if (link) {
    file.delete();
    return { uri: link, link: true };
  }
  return { uri: file.uri, link: false, mimeType: file.type || undefined };
}

export async function openDownloaded(file: DownloadedFile, fileName: string, _mode: DownloadMode = 'save'): Promise<void> {
  if (file.link) {
    await WebBrowser.openBrowserAsync(file.uri);
    return;
  }
  if (!(await Sharing.isAvailableAsync())) {
    throw new ApiRequestError("Sharing files isn't available on this device.");
  }
  await Sharing.shareAsync(file.uri, { mimeType: file.mimeType, dialogTitle: fileName });
}

export async function openOrSaveDownload(path: string, fileName: string, mode: DownloadMode = 'save'): Promise<void> {
  await openDownloaded(await fetchDownload(path, fileName), fileName, mode);
}
