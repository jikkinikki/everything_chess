import { fetchGamesInMonth } from './api'
import { canBeOpened, gameIdOf, toGameSummary, type GameSummary } from './gameSummary'

const MONTH = /^\d{4}-\d{2}$/

/** Finds one game in a player's archive for a month, or null if it is not there or cannot be opened. */
export async function findGame(username: string, month: string, gameId: string): Promise<GameSummary | null> {
  if (!MONTH.test(month)) return null
  const games = await fetchGamesInMonth(username, month)
  const game = games.find((candidate) => gameIdOf(candidate.url) === gameId)
  return game && canBeOpened(game) ? toGameSummary(game, month) : null
}
