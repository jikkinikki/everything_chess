import PocketBase from 'pocketbase'

/**
 * The one PocketBase client of the app. It talks to the page's own origin by default: in development
 * Vite passes /api on to PocketBase, and in production PocketBase serves the page itself.
 * Set VITE_POCKETBASE_URL to reach a PocketBase somewhere else.
 *
 * The client keeps the signed-in user in localStorage, so they stay signed in after a reload.
 */
export const pb = new PocketBase(import.meta.env.VITE_POCKETBASE_URL || '/')
