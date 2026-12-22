// Keeps bits of page state in the URL's query string, so a reload or a shared link restores them.

/** Every query key the app uses, in one place so the parts of the app that share one agree on its name. */
export const QUERY_KEYS = {
  /** The chess.com player whose games are listed. */
  user: 'user',
  /** The open game's chess.com id, e.g. "live/123456789". */
  game: 'game',
  /** The month of the player's archive the open game is in, e.g. "2026-11". */
  month: 'month',
  /** How many half-moves into the open game the replay is. */
  ply: 'ply',
} as const

export function readUrlQuery(key: string): string | null {
  return new URLSearchParams(window.location.search).get(key)
}

/**
 * Sets the given keys, and removes those given null. Changes the current history entry instead of
 * adding one, so the back button still leaves the page.
 */
export function writeUrlQuery(changes: Record<string, string | null>): void {
  const url = new URL(window.location.href)
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) url.searchParams.delete(key)
    else url.searchParams.set(key, value)
  }
  window.history.replaceState(window.history.state, '', url)
}
