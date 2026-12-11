/**
 * Web version of default-template.ts: the built-in company template downloads
 * like any other file.
 */
import { Asset } from 'expo-asset';

import type { PickedFile } from './file-transfer';

/* eslint-disable @typescript-eslint/no-require-imports -- bundled assets are loaded with require() */
export const DEFAULT_TEMPLATE = {
  id: 'builtin',
  title: 'BotsPlanet default (v1)',
  fileName: 'BotsPlanet default (v1).docx',
  version: 1,
  module: require('../../assets/templates/botsplanet-default-v1.docx') as number,
  pages: [
    require('../../assets/templates/botsplanet-default-v1-page-1.png') as number,
    require('../../assets/templates/botsplanet-default-v1-page-2.png') as number,
  ],
};
/* eslint-enable @typescript-eslint/no-require-imports */

export const PAGE_ASPECT = 1100 / 1556;

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const assetUri = () => Asset.fromModule(DEFAULT_TEMPLATE.module).uri;

export async function saveDefaultTemplate() {
  const link = document.createElement('a');
  link.href = assetUri();
  link.download = DEFAULT_TEMPLATE.fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function defaultTemplateAsUpload(): Promise<PickedFile> {
  const blob = await (await fetch(assetUri())).blob();
  const webFile = new Blob([blob], { type: DOCX_MIME });
  return { name: DEFAULT_TEMPLATE.fileName, uri: assetUri(), mimeType: DOCX_MIME, size: webFile.size, webFile };
}
