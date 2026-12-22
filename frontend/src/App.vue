<script setup lang="ts">
import { reactive } from 'vue'
import ChessBoard from '@/components/ChessBoard.vue'
import { ChessGame } from '@/lib/chess/ChessGame'

const SAMPLE_PGN = '1. e4 d5 2. e5 f5 3. exf6 Nc6 4. fxg7 Bd7 5. gxh8=Q e6 6. Nf3 Qe7 7. Bc4 O-O-O 8. O-O'

const game = reactive(ChessGame.fromPgn(SAMPLE_PGN))
</script>

<template>
  <main class="demo">
    <ChessBoard :position="game.position" smooth />
    <div class="controls">
      <button @click="game.goToStart()">⏮</button>
      <button @click="game.previous()">◀</button>
      <span>{{ game.currentPly }} / {{ game.lastPly }}</span>
      <button @click="game.next()">▶</button>
      <button @click="game.goToEnd()">⏭</button>
    </div>
  </main>
</template>

<style scoped>
.demo {
  max-width: 480px;
  margin: 2rem auto;
}

.controls {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 0.5rem;
  margin-top: 1rem;
}
</style>
