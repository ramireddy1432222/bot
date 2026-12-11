/**
 * Calls to the auth backend.
 *
 * The server address comes from EXPO_PUBLIC_API_URL (see .env.example). The
 * endpoint path and request body below are assumptions: change them to match
 * the backend's real password-reset route.
 */

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');

/** POST { email } here to email the user a reset link. */
const PASSWORD_RESET_PATH = '/auth/forgot-password';

const TIMEOUT_MS = 15000;

/** A failure with a message that can be shown to the user as-is. */
export class AuthApiError extends Error {}

/** Loose check for a usable email address: something@something.tld, no spaces. */
export const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());

/**
 * Asks the backend to email a password-reset link.
 *
 * Resolves the same way whether or not an account exists for the address
 * (a 404 counts as sent), so the screen can't be used to find out which
 * emails are registered.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  if (!API_URL) {
    throw new AuthApiError("Password reset isn't set up yet. Please contact your administrator.");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${API_URL}${PASSWORD_RESET_PATH}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email: email.trim() }),
      signal: controller.signal,
    });
  } catch {
    throw new AuthApiError("Couldn't reach the server. Check your connection and try again.");
  } finally {
    clearTimeout(timer);
  }

  if (response.ok || response.status === 404) return;
  if (response.status === 400 || response.status === 422) {
    throw new AuthApiError('Please enter a valid email address.');
  }
  if (response.status === 429) {
    throw new AuthApiError('Too many requests. Please wait a few minutes and try again.');
  }
  throw new AuthApiError("Couldn't send the reset link right now. Please try again later.");
}
