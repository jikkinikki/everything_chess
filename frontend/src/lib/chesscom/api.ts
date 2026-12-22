import type { ChessComArchiveList, ChessComGame, ChessComMonthlyArchive } from './types'

// chess.com does not rate limit requests made one after another, only parallel ones.
// So every caller here awaits one request before starting the next.

const API_BASE = 'https://api.chess.com/pub'

export type ChessComErrorKind = 'notFound' | 'rateLimited' | 'unavailable'

export class ChessComError extends Error {
  readonly kind: ChessComErrorKind

  constructor(kind: ChessComErrorKind, message: string) {
    super(message)
    this.kind = kind
  }
}

/** The player's monthly archive URLs, newest first. */
export async function fetchArchiveUrls(username: string): Promise<string[]> {
  const { archives } = await getJson<ChessComArchiveList>(`${gamesUrlOf(username)}/archives`)
  return [...archives].reverse()
}

export async function fetchGamesInArchive(archiveUrl: string): Promise<ChessComGame[]> {
  const { games } = await getJson<ChessComMonthlyArchive>(archiveUrl)
  return games
}

/** The player's games in one month, given as "2026-11". */
export async function fetchGamesInMonth(username: string, month: string): Promise<ChessComGame[]> {
  const [year, monthNumber] = month.split('-')
  return fetchGamesInArchive(`${gamesUrlOf(username)}/${year}/${monthNumber}`)
}

/** Archive URLs end in the year and month: ".../games/2026/11" → "2026-11". */
export function monthOfArchive(archiveUrl: string): string {
  const [year, monthNumber] = archiveUrl.split('/').slice(-2)
  return `${year}-${monthNumber}`
}

function gamesUrlOf(username: string): string {
  return `${API_BASE}/player/${encodeURIComponent(normalizeUsername(username))}/games`
}

function normalizeUsername(username: string): string {
  return username.trim().toLowerCase()
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetchOrFail(url)
  if (!response.ok) throw errorForStatus(response.status)
  return (await response.json()) as T
}

async function fetchOrFail(url: string): Promise<Response> {
  try {
    return await fetch(url)
  } catch {
    throw new ChessComError('unavailable', 'Could not reach chess.com.')
  }
}

function errorForStatus(status: number): ChessComError {
  if (status === 404) return new ChessComError('notFound', 'chess.com has no data for this player.')
  if (status === 429) return new ChessComError('rateLimited', 'chess.com is busy. Wait a moment and try again.')
  return new ChessComError('unavailable', `chess.com answered with an error (${status}).`)
}
