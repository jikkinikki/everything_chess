import { ref } from 'vue'
import { ChessComError, fetchArchiveUrls, fetchGamesInArchive, monthOfArchive } from '@/lib/chesscom/api'
import { canBeOpened, newestFirst, toGameSummary, type GameSummary } from '@/lib/chesscom/gameSummary'

/** Most months fetched in one go, so a player with empty recent months doesn't cause a long burst of requests. */
const MAX_MONTHS_PER_LOAD = 3

/** One search: which monthly archives exist and how far back we have loaded. */
interface ArchiveCursor {
  username: string
  archiveUrls: string[]
  nextIndex: number
}

/**
 * Loads a chess.com player's games, newest month first, one request at a time.
 * Starting a new search makes any still-running older search stop and be ignored.
 */
export function useChessComGames() {
  const games = ref<GameSummary[]>([])
  const searchedUsername = ref<string | null>(null)
  const isLoading = ref(false)
  const errorMessage = ref<string | null>(null)
  const hasOlderGames = ref(false)

  let currentCursor: ArchiveCursor | null = null

  async function search(username: string): Promise<void> {
    const cursor: ArchiveCursor = { username, archiveUrls: [], nextIndex: 0 }
    currentCursor = cursor
    resetResults(username)

    await whileLoading(cursor, async () => {
      cursor.archiveUrls = await fetchArchiveUrls(username)
      await loadNextMonths(cursor)
    })
  }

  async function loadOlderGames(): Promise<void> {
    const cursor = currentCursor
    if (!cursor || isLoading.value) return
    await whileLoading(cursor, () => loadNextMonths(cursor))
  }

  /** Loads months until it finds at least one game or reaches MAX_MONTHS_PER_LOAD. */
  async function loadNextMonths(cursor: ArchiveCursor): Promise<void> {
    let gamesFound = 0

    for (let month = 0; month < MAX_MONTHS_PER_LOAD && gamesFound === 0; month++) {
      const archiveUrl = cursor.archiveUrls[cursor.nextIndex]
      if (!archiveUrl) break
      cursor.nextIndex++

      const monthGames = await fetchGamesInArchive(archiveUrl)
      if (!isCurrent(cursor)) return

      const month = monthOfArchive(archiveUrl)
      const summaries = monthGames
        .filter(canBeOpened)
        .map((game) => toGameSummary(game, month))
        .sort(newestFirst)
      games.value.push(...summaries)
      gamesFound += summaries.length
    }

    hasOlderGames.value = cursor.nextIndex < cursor.archiveUrls.length
  }

  async function whileLoading(cursor: ArchiveCursor, task: () => Promise<void>): Promise<void> {
    isLoading.value = true
    try {
      await task()
    } catch (error) {
      if (isCurrent(cursor)) errorMessage.value = messageFor(error, cursor.username)
    } finally {
      if (isCurrent(cursor)) isLoading.value = false
    }
  }

  function resetResults(username: string): void {
    games.value = []
    searchedUsername.value = username
    errorMessage.value = null
    hasOlderGames.value = false
  }

  function isCurrent(cursor: ArchiveCursor): boolean {
    return cursor === currentCursor
  }

  return { games, searchedUsername, isLoading, errorMessage, hasOlderGames, search, loadOlderGames }
}

function messageFor(error: unknown, username: string): string {
  if (!(error instanceof ChessComError)) return 'Something went wrong while loading games.'
  if (error.kind === 'notFound') return `No chess.com player called "${username}".`
  return error.message
}
