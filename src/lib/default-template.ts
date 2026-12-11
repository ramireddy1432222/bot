/**
 * The built-in company template: the BotsPlanet default (v1), a Word file that
 * ships inside the app (assets/templates/botsplanet-default-v1.docx), so there
 * is always a company template, even with no server connected.
 * (Web: default-template.web.ts.)
 *
 * `pages` are pictures of its pages (made from the .docx with Word), for the
 * thumbnail and the Preview: phones can't draw a Word file themselves.
 *
 * To change it: put the new .docx and its page pictures in assets/templates/,
 * point the require() calls at them here and in default-template.web.ts,
 * update the names, and restart with `npx expo start -c`.
 */
import { Asset } from 'expo-asset';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { PickedFile } from './file-transfer';

/* eslint-disable @typescript-eslint/no-require-imports -- bundled assets are loaded with require(); Metro turns each into an asset id */
export const DEFAULT_TEMPLATE = {
  id: 'builtin',
  title: 'BotsPlanet default (v1)',
  /** Used as the file's name when it's saved or uploaded. */
  fileName: 'BotsPlanet default (v1).docx',
  version: 1,
  module: require('../../assets/templates/botsplanet-default-v1.docx') as number,
  /** Page pictures, 1100 × 1556 px (A4). */
  pages: [
    require('../../assets/templates/botsplanet-default-v1-page-1.png') as number,
    require('../../assets/templates/botsplanet-default-v1-page-2.png') as number,
  ],
};
/* eslint-enable @typescript-eslint/no-require-imports */

/** Width ÷ height of the page pictures. */
export const PAGE_ASPECT = 1100 / 1556;

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** The bundled .docx, copied to the cache under its readable name. */
async function readableCopy(): Promise<File> {
  const asset = Asset.fromModule(DEFAULT_TEMPLATE.module);
  await asset.downloadAsync();
  if (!asset.localUri) throw new Error("Couldn't open the built-in company template.");
  const copy = new File(Paths.cache, DEFAULT_TEMPLATE.fileName);
  if (copy.exists) copy.delete();
  await new File(asset.localUri).copy(copy);
  return copy;
}

/** Opens the share sheet with the built-in template: save it to Files / Drive, open it in Word, or send it on. */
export async function saveDefaultTemplate() {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Sharing files isn't available on this device.");
  }
  const copy = await readableCopy();
  await Sharing.shareAsync(copy.uri, {
    mimeType: DOCX_MIME,
    UTI: 'org.openxmlformats.wordprocessingml.document',
    dialogTitle: DEFAULT_TEMPLATE.fileName,
  });
}

/** The built-in template as a file to upload, for making it the company template on the server. */
export async function defaultTemplateAsUpload(): Promise<PickedFile> {
  const copy = await readableCopy();
  return { name: DEFAULT_TEMPLATE.fileName, uri: copy.uri, mimeType: DOCX_MIME, size: copy.size };
}
