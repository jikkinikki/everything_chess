<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import ChessBoard from '@/components/ChessBoard.vue'
import ChessComGameSearch from '@/components/ChessComGameSearch.vue'
import EvaluationBar from '@/components/EvaluationBar.vue'
import { useEngineEvaluation } from '@/composables/useEngineEvaluation'
import { ChessGame } from '@/lib/chess/ChessGame'
import type { MoveRequest } from '@/lib/chess/types'
import { findGame } from '@/lib/chesscom/findGame'
import { includesPlayer, type GameSummary } from '@/lib/chesscom/gameSummary'
import { QUERY_KEYS, readUrlQuery, writeUrlQuery } from '@/lib/urlQuery'

const ENGINE_DEPTH = 18

// A replay: moving a piece starts an exploration, and the original game stays where it was.
const replay = ref(new ChessGame())
const exploration = ref<ChessGame | null>(null)
const activeGame = computed(() => exploration.value ?? replay.value)

const openedGame = ref<GameSummary | null>(null)
const openError = ref<string | null>(null)

const { evaluation, depth, bestLine } = useEngineEvaluation(() => activeGame.value.fen, ENGINE_DEPTH)

function openGame(game: GameSummary, ply = 0): void {
  try {
    replay.value = ChessGame.fromPgn(game.pgn)
  } catch {
    openError.value = 'Could not read the moves of this game.'
    return
  }
  replay.value.goTo(ply)
  exploration.value = null
  openedGame.value = game
  openError.value = null
  showGameInUrl(game)
}

// The open game and the replay's move are kept in the URL, next to the searched player, so a reload
// or a shared link opens the same position. An exploration is not kept: the link opens the replay.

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
  const ply = replay.value.currentPly
  return { [QUERY_KEYS.ply]: ply > 0 ? String(ply) : null }
}

watch(
  () => replay.value.currentPly,
  () => {
    if (isGameInUrl) writeUrlQuery(plyQuery())
  },
)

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

function handleMove(request: MoveRequest): void {
  const nextGame = activeGame.value.withMove(request)
  if (nextGame) exploration.value = nextGame
}

function backToReplay(): void {
  exploration.value = null
}

/** Explores the engine's best line: plays its best move, and ▶ steps through the rest of the line. */
function exploreBestLine(): void {
  if (!bestLine.value) return
  const lineGame = activeGame.value.withLine(bestLine.value)
  if (lineGame) exploration.value = lineGame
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
          :disabled="!bestLine"
          title="Play the engine's best move, then ▶ or → to follow its line"
          @click="exploreBestLine()"
        >
          Best move
        </button>
      </div>
      <div v-if="exploration" class="controls">
        <span>Exploring</span>
        <button @click="backToReplay()">Back to game</button>
      </div>
    </section>

    <aside class="side-panel">
      <ChessComGameSearch :selected-game-id="openedGame?.id" @select="openGame($event)" @search="handleSearch" />
      <p v-if="openError" class="open-error">{{ openError }}</p>
    </aside>
  </main>
</template>

<style scoped>
.demo {
  /* As big as the window's height allows, leaving room for the title and controls around it. */
  --board-size: clamp(320px, calc(100vh - 13rem), 1000px);
  /* The evaluation bar and the gap beside the board. */
  --board-side-width: 36px;

  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 2rem;
  max-width: 1600px;
  margin: 2rem auto;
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
