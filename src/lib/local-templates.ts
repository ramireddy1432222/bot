/**
 * Company templates kept on this device, for when no server is connected
 * (web: local-templates.web.ts).
 *
 * Uploaded Word files are copied into the app's own storage
 * (document-space/<id>.docx) and a small state file remembers them and which
 * template is in use. Both survive app restarts. The built-in BotsPlanet
 * default (lib/default-template) is in use until another one is chosen.
 */
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { DOCX_MIME } from './default-template';
import type { PickedFile } from './file-transfer';
import { cleanState, INITIAL_STATE, type LocalTemplate, type LocalTemplateState } from './local-templates-shared';

export { BUILT_IN_ID, INITIAL_STATE } from './local-templates-shared';
export type { LocalTemplate, LocalTemplateState } from './local-templates-shared';

const dir = new Directory(Paths.document, 'document-space');
const stateFile = new File(dir, 'state.json');
const fileOf = (id: string) => new File(dir, `${id}.docx`);

const ensureDir = () => {
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
};

export async function readLocalState(): Promise<LocalTemplateState> {
  if (!stateFile.exists) return INITIAL_STATE;
  try {
    return cleanState(JSON.parse(await stateFile.text()), (id) => fileOf(id).exists);
  } catch {
    return INITIAL_STATE;
  }
}

export async function writeLocalState(state: LocalTemplateState) {
  ensureDir();
  if (!stateFile.exists) stateFile.create();
  stateFile.write(JSON.stringify(state));
}

/** Keeps a copy of a picked file under `id`. */
export async function storeLocalFile(id: string, picked: PickedFile) {
  ensureDir();
  await new File(picked.uri).copy(fileOf(id), { overwrite: true });
}

export async function deleteLocalFile(id: string) {
  const f = fileOf(id);
  if (f.exists) f.delete();
}

/** The stored file, copied to the cache under its readable name. */
async function readableCopy(t: LocalTemplate): Promise<File> {
  const stored = fileOf(t.id);
  if (!stored.exists) throw new Error(`“${t.fileName}” is no longer on this device.`);
  const copy = new File(Paths.cache, t.fileName);
  if (copy.exists) copy.delete();
  await stored.copy(copy);
  return copy;
}

/**
 * 'preview' opens the file in the phone's viewer (Quick Look on iPhone, an app
 * that opens Word files on Android), falling back to the share sheet.
 * 'save' opens the share sheet: save to Files / Drive, or send it on.
 * Resolves with a note when the fallback was used.
 */
export async function openLocalFile(t: LocalTemplate, mode: 'preview' | 'save'): Promise<string | void> {
  const copy = await readableCopy(t);
  if (mode === 'preview') {
    try {
      await copy.preview({ title: t.fileName, mimeType: DOCX_MIME });
      return;
    } catch {
      // No viewer for Word files on this phone: offer the share sheet instead.
    }
  }
  if (!(await Sharing.isAvailableAsync())) throw new Error("Sharing files isn't available on this device.");
  await Sharing.shareAsync(copy.uri, {
    mimeType: DOCX_MIME,
    UTI: 'org.openxmlformats.wordprocessingml.document',
    dialogTitle: t.fileName,
  });
  if (mode === 'preview') return 'No app on this phone shows Word files, so it opened in the share sheet.';
}
