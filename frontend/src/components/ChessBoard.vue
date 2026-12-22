<script setup lang="ts">
import { FILES, RANKS, fileIndexOf, isLightSquare, makeSquare, rankIndexOf } from '@/lib/chess/squares'
import type { Piece, Position, Square } from '@/lib/chess/types'

withDefaults(
  defineProps<{
    position: Position
    smooth?: boolean
  }>(),
  { smooth: false },
)

/** Squares in reading order: rank 8 at the top, a-file on the left. */
const squares: Square[] = [...RANKS].reverse().flatMap((rank) => FILES.map((file) => makeSquare(file, rank)))

function pieceImage(piece: Piece): string {
  return new URL(`../assets/pieces/${piece.color}${piece.type}.svg`, import.meta.url).href
}

/** Each piece is one square in size, so translating by 100% moves it exactly one square. */
function pieceTransform(piece: Piece): string {
  const column = fileIndexOf(piece.square)
  const row = 7 - rankIndexOf(piece.square)
  return `translate(${column * 100}%, ${row * 100}%)`
}
</script>

<template>
  <div class="board">
    <div
      v-for="square in squares"
      :key="square"
      class="square"
      :class="isLightSquare(square) ? 'light' : 'dark'"
    />
    <img
      v-for="piece in position"
      :key="piece.id"
      class="piece"
      :class="{ smooth }"
      :src="pieceImage(piece)"
      :alt="`${piece.color}${piece.type}`"
      :style="{ transform: pieceTransform(piece) }"
      draggable="false"
    />
  </div>
</template>

<style scoped>
.board {
  position: relative;
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  width: 100%;
  aspect-ratio: 1;
}

.square.light {
  background: #f0d9b5;
}

.square.dark {
  background: #b58863;
}

.piece {
  position: absolute;
  top: 0;
  left: 0;
  width: 12.5%;
  height: 12.5%;
  user-select: none;
}

.piece.smooth {
  transition: transform 0.25s ease;
}
</style>
