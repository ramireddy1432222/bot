/**
 * Saving and opening text files on iOS / Android.
 * (Web uses file-transfer.web.ts: a browser download and the browser's file picker.)
 */
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export type SaveTextFileOptions = {
  /** e.g. 'text/csv' (Android share sheet). */
  mimeType: string;
  /** Apple Uniform Type Identifier, e.g. 'public.comma-separated-values-text' (iOS share sheet). */
  uti?: string;
};

/**
 * Writes `content` to a file and opens the share sheet, where the admin can
 * save it to Files / Drive or send it on. Resolves once the sheet is closed.
 */
export async function saveTextFile(fileName: string, content: string, { mimeType, uti }: SaveTextFileOptions) {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Sharing files isn't available on this device.");
  }
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType, UTI: uti, dialogTitle: fileName });
}

export async function saveBinaryFile(fileName: string, content: ArrayBuffer, { mimeType, uti }: SaveTextFileOptions) {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Sharing files isn't available on this device.");
  }
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(new Uint8Array(content));
  await Sharing.shareAsync(file.uri, { mimeType, UTI: uti, dialogTitle: fileName });
}

export async function readFileBytes(file: PickedFile): Promise<Uint8Array> {
  return new File(file.uri).bytes();
}

export type PickedTextFile = { name: string; text: string };

/** A file chosen for upload. `size` is in bytes when known; `webFile` is set on web only. */
export type PickedFile = { name: string; uri: string; mimeType: string; size?: number; webFile?: Blob };

/** Lets the admin choose a file to upload, or null if they cancel. */
export async function pickFile(mimeTypes: string[]): Promise<PickedFile | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: mimeTypes, copyToCacheDirectory: true });
  if (result.canceled) return null;
  const asset = result.assets[0];
  return {
    name: asset.name,
    uri: asset.uri,
    mimeType: asset.mimeType ?? 'application/octet-stream',
    size: asset.size ?? new File(asset.uri).size,
  };
}

/** The first `count` bytes of a picked file, e.g. to check what kind of file it really is. */
export async function readFileStart(file: PickedFile, count: number): Promise<Uint8Array> {
  const handle = new File(file.uri).open();
  try {
    return await handle.readBytes(count);
  } finally {
    handle.close();
  }
}

/** Adds a picked file to a multipart form. */
export function appendFile(form: FormData, field: string, file: PickedFile) {
  // React Native's FormData uploads a { uri, name, type } object as the file's bytes.
  form.append(field, { uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob);
}

/** Lets the admin choose a file and returns its text, or null if they cancel. */
export async function pickTextFile(mimeTypes: string[]): Promise<PickedTextFile | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: mimeTypes, copyToCacheDirectory: true });
  if (result.canceled) return null;
  const asset = result.assets[0];
  return { name: asset.name, text: await new File(asset.uri).text() };
}
