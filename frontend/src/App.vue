<script setup lang="ts">
import { computed, ref } from 'vue'
import ChessBoard from '@/components/ChessBoard.vue'
import ChessComGameSearch from '@/components/ChessComGameSearch.vue'
import EvaluationBar from '@/components/EvaluationBar.vue'
import { useEngineEvaluation } from '@/composables/useEngineEvaluation'
import { ChessGame } from '@/lib/chess/ChessGame'
import type { MoveRequest } from '@/lib/chess/types'
import type { GameSummary } from '@/lib/chesscom/gameSummary'

const ENGINE_DEPTH = 18

// A replay: moving a piece starts an exploration, and the original game stays where it was.
const replay = ref(new ChessGame())
const exploration = ref<ChessGame | null>(null)
const activeGame = computed(() => exploration.value ?? replay.value)

const openedGame = ref<GameSummary | null>(null)
const openError = ref<string | null>(null)

const { evaluation, depth } = useEngineEvaluation(() => activeGame.value.fen, ENGINE_DEPTH)

function openGame(game: GameSummary): void {
  try {
    replay.value = ChessGame.fromPgn(game.pgn)
    exploration.value = null
    openedGame.value = game
    openError.value = null
  } catch {
    openError.value = 'Could not read the moves of this game.'
  }
}

function handleMove(request: MoveRequest): void {
  const nextGame = activeGame.value.withMove(request)
  if (nextGame) exploration.value = nextGame
}

function backToReplay(): void {
  exploration.value = null
}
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
      </div>
      <div v-if="exploration" class="controls">
        <span>Exploring</span>
        <button @click="backToReplay()">Back to game</button>
      </div>
    </section>

    <aside class="side-panel">
      <ChessComGameSearch :selected-game-id="openedGame?.id" @select="openGame" />
      <p v-if="openError" class="open-error">{{ openError }}</p>
    </aside>
  </main>
</template>

<style scoped>
.demo {
  display: flex;
  flex-wrap: wrap;
  gap: 2rem;
  max-width: 960px;
  margin: 2rem auto;
  padding: 0 1rem;
}

.board-area {
  flex: 1 1 400px;
  max-width: 520px;
}

.side-panel {
  flex: 1 1 280px;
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
