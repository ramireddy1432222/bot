/**
 * Types and helpers shared by local-templates.ts (phones) and
 * local-templates.web.ts. Kept apart because on web, "./local-templates"
 * resolves to the .web file itself.
 */

export type LocalTemplate = {
  id: string;
  /** The uploaded file's name, e.g. "Hasman_Letterhead_Template.docx". */
  fileName: string;
  /** 2, 3, …: the BotsPlanet default is version 1. */
  version: number;
  /** ISO date and time. */
  uploadedAt: string;
  uploadedBy?: string;
  /** Bytes. */
  size: number;
};

export type LocalTemplateState = {
  /** The template in use: an upload's id, BUILT_IN_ID, or null for none. */
  inUseId: string | null;
  /** Newest first. */
  uploads: LocalTemplate[];
};

export const BUILT_IN_ID = 'builtin';

/** Before anything is chosen, the BotsPlanet default is in use. */
export const INITIAL_STATE: LocalTemplateState = { inUseId: BUILT_IN_ID, uploads: [] };

/**
 * A saved state, cleaned up: uploads whose file has gone are dropped, and if
 * the one in use is gone, the BotsPlanet default is in use again.
 */
export function cleanState(saved: Partial<LocalTemplateState>, fileExists: (id: string) => boolean): LocalTemplateState {
  const uploads = (saved.uploads ?? []).filter((t) => fileExists(t.id));
  const inUseId = saved.inUseId === undefined ? BUILT_IN_ID : saved.inUseId;
  const inUseGone = inUseId !== null && inUseId !== BUILT_IN_ID && !uploads.some((t) => t.id === inUseId);
  return { inUseId: inUseGone ? BUILT_IN_ID : inUseId, uploads };
}
