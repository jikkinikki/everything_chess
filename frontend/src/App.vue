<script setup lang="ts">
import { computed, ref } from 'vue'
import ChessBoard from '@/components/ChessBoard.vue'
import EvaluationBar from '@/components/EvaluationBar.vue'
import { useEngineEvaluation } from '@/composables/useEngineEvaluation'
import { ChessGame } from '@/lib/chess/ChessGame'
import type { MoveRequest } from '@/lib/chess/types'

const ENGINE_DEPTH = 18

const SAMPLE_PGN = '1. e4 d5 2. e5 f5 3. exf6 Nc6 4. fxg7 Bd7 5. gxh8=Q e6 6. Nf3 Qe7 7. Bc4 O-O-O 8. O-O'

// A replay: moving a piece starts an exploration, and the original game stays where it was.
const replay = ref(ChessGame.fromPgn(SAMPLE_PGN))
const exploration = ref<ChessGame | null>(null)
const activeGame = computed(() => exploration.value ?? replay.value)

const { evaluation, depth } = useEngineEvaluation(() => activeGame.value.fen, ENGINE_DEPTH)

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
  </main>
</template>

<style scoped>
.demo {
  max-width: 480px;
  margin: 2rem auto;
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
</style>
