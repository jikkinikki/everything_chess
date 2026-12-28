<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import AccountButtons from '@/components/AccountButtons.vue'
import ChessBoard from '@/components/ChessBoard.vue'
import ChessComGameSearch from '@/components/ChessComGameSearch.vue'
import EvaluationBar from '@/components/EvaluationBar.vue'
import { useEngineEvaluation } from '@/composables/useEngineEvaluation'
import { ChessGame } from '@/lib/chess/ChessGame'
import { GameTree, type Line } from '@/lib/chess/GameTree'
import { STANDARD_START_FEN } from '@/lib/chess/fen'
import type { ChessMove, MoveRequest } from '@/lib/chess/types'
import { findGame } from '@/lib/chesscom/findGame'
import { gradeMove } from '@/lib/engine/moveQuality'
import { includesPlayer, type GameSummary } from '@/lib/chesscom/gameSummary'
import { QUERY_KEYS, readUrlQuery, writeUrlQuery } from '@/lib/urlQuery'

const ENGINE_DEPTH = 18

// The game is the main line of a tree. Moving a piece, or asking for the best move, adds a branch to
// the tree (or follows one explored before) and shows it. The board shows one line at a time.
const tree = shallowRef(new GameTree(STANDARD_START_FEN, []))
const activeLine = shallowRef<Line>(tree.value.mainLine)
/** The line on the board, from the start of the game, and how far into it the board is. */
const activeGame = ref(new ChessGame())
const isExploring = computed(() => activeLine.value !== tree.value.mainLine)

/** How far into the main line the board is: where a branch on the board leaves it, if not before. */
const mainLinePly = computed(() =>
  Math.min(activeGame.value.currentPly, tree.value.pliesOnMainLine(activeLine.value)),
)

const openedGame = ref<GameSummary | null>(null)
const openError = ref<string | null>(null)

/** The position before the move on the board, or null at the start. */
const fenBeforeMove = computed(() => {
  const ply = activeGame.value.currentPly
  return ply > 0 ? activeGame.value.fenAt(ply - 1) : null
})

const { evaluation, depth, findBestLine, fullAnalysis } = useEngineEvaluation(
  () => activeGame.value.fen,
  ENGINE_DEPTH,
  { alsoAnalyse: () => fenBeforeMove.value },
)

/**
 * How good the move on the board was, shown on the square it ended on: a star if it was the engine's
 * best move, otherwise graded by how much of the mover's winning chances it gave away. Only full-depth
 * analyses of the positions before and after the move are compared, so a grade does not change later.
 */
const moveBadge = computed(() => {
  const game = activeGame.value
  const move = game.moves[game.currentPly - 1]
  const before = fenBeforeMove.value ? fullAnalysis(fenBeforeMove.value) : null
  if (!move || !before) return null

  if (before.bestMove && isSameMove(before.bestMove, move)) return { square: move.to, quality: 'best' as const }

  const after = fullAnalysis(game.fen)
  return after ? { square: move.to, quality: gradeMove(before.evaluation, after.evaluation, move.color) } : null
})

function showLine(line: Line, ply: number): void {
  activeLine.value = line
  activeGame.value = new ChessGame(tree.value.startFen, tree.value.movesOf(line))
  activeGame.value.goTo(ply)
}

function openGame(game: GameSummary, ply = 0): void {
  let replay: ChessGame
  try {
    replay = ChessGame.fromPgn(game.pgn)
  } catch {
    openError.value = 'Could not read the moves of this game.'
    return
  }
  tree.value = new GameTree(replay.startFen, replay.moves)
  showLine(tree.value.mainLine, ply)
  openedGame.value = game
  openError.value = null
  showGameInUrl(game)
}

// The open game and the move on the main line are kept in the URL, next to the searched player, so a
// reload or a shared link opens the same position. Branches are not kept: the link opens the main line.

/** False once the URL's player no longer has the open game in their archive, so it cannot be restored. */
let isGameInUrl = false

function showGameInUrl(game: GameSummary): void {
  isGameInUrl = true
  writeUrlQuery({ [QUERY_KEYS.game]: game.id, [QUERY_KEYS.month]: game.month, ...plyQuery() })
}

function removeGameFromUrl(): void {
  isGameInUrl = false
  writeUrlQuery({ [QUERY_KEYS.game]: null, [QUERY_KEYS.month]: null, [QUERY_KEYS.ply]: null })
}

function plyQuery(): Record<string, string | null> {
  const ply = mainLinePly.value
  return { [QUERY_KEYS.ply]: ply > 0 ? String(ply) : null }
}

watch(mainLinePly, () => {
  if (isGameInUrl) writeUrlQuery(plyQuery())
})

/** A game is looked up in the URL player's archive, so searching someone else forgets one that is not theirs. */
function handleSearch(username: string): void {
  const game = openedGame.value
  if (game && isGameInUrl && !includesPlayer(game, username)) removeGameFromUrl()
}

async function openGameFromUrl(): Promise<void> {
  const username = readUrlQuery(QUERY_KEYS.user)
  const gameId = readUrlQuery(QUERY_KEYS.game)
  const month = readUrlQuery(QUERY_KEYS.month)
  if (!username || !gameId || !month) return
  const ply = Number(readUrlQuery(QUERY_KEYS.ply)) || 0

  let game: GameSummary | null = null
  try {
    game = await findGame(username, month, gameId)
  } catch {
    // Reported below like a game that is not there.
  }
  if (openedGame.value) return // Another game was picked while this one loaded.
  if (game) {
    openGame(game, ply)
  } else {
    openError.value = 'Could not load the game from the link.'
    removeGameFromUrl()
  }
}

onMounted(openGameFromUrl)

/** Plays moves from the position after `fromPly` moves of the line on the board, and shows the first. */
function playFrom(fromPly: number, requests: readonly MoveRequest[]): void {
  const line = tree.value.play(activeLine.value, fromPly, requests)
  if (line) showLine(line, fromPly + 1)
}

function handleMove(request: MoveRequest): void {
  playFrom(activeGame.value.currentPly, [request])
}

function backToGame(): void {
  showLine(tree.value.mainLine, mainLinePly.value)
}

const isFindingBestMove = ref(false)

/**
 * If the engine would have played something else than the move on the board, jumps to a branch with
 * its move in that move's place. If the move on the board is already its best, plays its next move.
 * Either way ▶ then follows the engine's line.
 */
async function playBestMove(): Promise<void> {
  if (isFindingBestMove.value) return
  isFindingBestMove.value = true
  const game = activeGame.value
  const ply = game.currentPly
  const boardChanged = () => activeGame.value !== game || game.currentPly !== ply

  try {
    const moveOnBoard = game.moves[ply - 1]
    if (moveOnBoard) {
      const lineInstead = await findBestLine(game.fenAt(ply - 1))
      if (boardChanged()) return
      if (lineInstead && !isSameMove(lineInstead[0]!, moveOnBoard)) return playFrom(ply - 1, lineInstead)
    }
    const lineFromHere = await findBestLine(game.fen)
    if (boardChanged()) return
    if (lineFromHere) playFrom(ply, lineFromHere)
  } finally {
    isFindingBestMove.value = false
  }
}

function isSameMove(request: MoveRequest, move: ChessMove): boolean {
  return request.from === move.from && request.to === move.to && request.promotion === move.promotion
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey || isTypingIn(event.target)) return
  if (event.key === 'ArrowRight') activeGame.value.next()
  else if (event.key === 'ArrowLeft') activeGame.value.previous()
  else return
  event.preventDefault()
}

function isTypingIn(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onUnmounted(() => window.removeEventListener('keydown', handleKeydown))
</script>

<template>
  <header class="app-header">
    <span class="app-name">Everything Chess</span>
    <AccountButtons />
  </header>

  <main class="demo">
    <section class="board-area">
      <p v-if="openedGame" class="game-title">
        {{ openedGame.white.username }} vs {{ openedGame.black.username }} · {{ openedGame.result }}
      </p>
      <div class="board-row">
        <EvaluationBar :evaluation="evaluation" />
        <div class="board-column">
          <ChessBoard
            :position="activeGame.position"
            :legal-moves="activeGame.legalMoves"
            :move-badge="moveBadge"
            smooth
            @move="handleMove"
          />
        </div>
      </div>
      <p class="engine-status">Stockfish depth {{ depth }} / {{ ENGINE_DEPTH }}</p>
      <div class="controls">
        <button @click="activeGame.goToStart()">⏮</button>
        <button @click="activeGame.previous()">◀</button>
        <span>{{ activeGame.currentPly }} / {{ activeGame.lastPly }}</span>
        <button @click="activeGame.next()">▶</button>
        <button @click="activeGame.goToEnd()">⏭</button>
        <button
          :disabled="isFindingBestMove"
          title="Swap the move on the board for the engine's best, or play its next move if it already was. Then ▶ or → follows its line."
          @click="playBestMove()"
        >
          Best move
        </button>
      </div>
      <div v-if="isExploring" class="controls">
        <span>Exploring a branch</span>
        <button @click="backToGame()">Back to game</button>
      </div>
    </section>

    <aside class="side-panel">
      <ChessComGameSearch :selected-game-id="openedGame?.id" @select="openGame($event)" @search="handleSearch" />
      <p v-if="openError" class="open-error">{{ openError }}</p>
    </aside>
  </main>
</template>

<style scoped>
.app-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  max-width: 1600px;
  margin: 0 auto;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid #e5e5e5;
}

.app-name {
  font-weight: bold;
  white-space: nowrap;
}

.demo {
  /* As big as the window's height allows, leaving room for the header, title and controls around it. */
  --board-size: clamp(320px, calc(100vh - 15rem), 1000px);
  /* The evaluation bar and the gap beside the board. */
  --board-side-width: 36px;

  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 2rem;
  max-width: 1600px;
  margin: 1.5rem auto;
  padding: 0 1rem;
}

/* Shrinks to the page width on narrow screens. */
.board-area {
  flex: 0 1 calc(var(--board-size) + var(--board-side-width));
  min-width: 0;
}

.side-panel {
  flex: 1 1 280px;
  max-width: 480px;
}

.game-title {
  margin: 0 0 0.5rem;
  font-weight: bold;
}

.board-row {
  display: flex;
  gap: 8px;
}

.board-column {
  flex: 1;
  min-width: 0;
}

.engine-status {
  margin: 0.5rem 0 0;
  text-align: center;
  font-size: 0.8rem;
  color: #777;
}

.controls {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 0.5rem;
  margin-top: 1rem;
}

.open-error {
  color: #c9483a;
  font-size: 0.85rem;
}
</style>
