/**
 * Web version of file-transfer.ts: a normal browser download, and the
 * browser's file picker (expo-file-system doesn't run on web).
 */
import * as DocumentPicker from 'expo-document-picker';

import type { PickedFile, PickedTextFile, SaveTextFileOptions } from './file-transfer';

export type { PickedFile, PickedTextFile, SaveTextFileOptions } from './file-transfer';

export async function pickFile(mimeTypes: string[]): Promise<PickedFile | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: mimeTypes });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const webFile = asset.file ?? (await (await fetch(asset.uri)).blob());
  return { name: asset.name, uri: asset.uri, mimeType: asset.mimeType ?? webFile.type, size: webFile.size, webFile };
}

export async function readFileStart(file: PickedFile, count: number): Promise<Uint8Array> {
  const blob = file.webFile ?? (await (await fetch(file.uri)).blob());
  return new Uint8Array(await blob.slice(0, count).arrayBuffer());
}

export function appendFile(form: FormData, field: string, file: PickedFile) {
  form.append(field, file.webFile ?? new Blob(), file.name);
}

export async function saveTextFile(fileName: string, content: string, { mimeType }: SaveTextFileOptions) {
  const url = URL.createObjectURL(new Blob([content], { type: `${mimeType};charset=utf-8` }));
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    // Give the browser a moment to start the download before freeing the file.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function saveBinaryFile(fileName: string, content: ArrayBuffer, { mimeType }: SaveTextFileOptions) {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function readFileBytes(file: PickedFile): Promise<Uint8Array> {
  const blob = file.webFile ?? (await (await fetch(file.uri)).blob());
  return new Uint8Array(await blob.arrayBuffer());
}

export async function pickTextFile(mimeTypes: string[]): Promise<PickedTextFile | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: mimeTypes, base64: false });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const text = asset.file ? await asset.file.text() : await (await fetch(asset.uri)).text();
  return { name: asset.name, text };
}
