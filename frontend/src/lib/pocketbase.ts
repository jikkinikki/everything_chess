import PocketBase, { ClientResponseError } from 'pocketbase'

/**
 * The one PocketBase client of the app. It talks to the page's own origin by default: in development
 * Vite passes /api on to PocketBase, and in production PocketBase serves the page itself.
 * Set VITE_POCKETBASE_URL to reach a PocketBase somewhere else.
 *
 * The client keeps the signed-in user in localStorage, so they stay signed in after a reload.
 */
export const pb = new PocketBase(import.meta.env.VITE_POCKETBASE_URL || '/')

/**
 * What to tell the user when a request to PocketBase fails. `refused` is for when PocketBase understood
 * the request and said no: what that means depends on what was asked.
 */
export function errorMessageFor(error: unknown, refused: string): string {
  if (!(error instanceof ClientResponseError)) return 'Something went wrong. Please try again.'
  if (error.status === 0 || error.status >= 500) return 'Could not reach the server. Please try again in a moment.'
  if (error.status === 429) return 'Too many attempts. Please wait a minute and try again.'
  return refused
}
