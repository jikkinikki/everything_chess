<script setup lang="ts">
import { computed } from 'vue'
import { pieceImage } from '@/assets/pieces'
import { squareTransform } from '@/lib/boardGeometry'
import { RANKS, fileOf, makeSquare } from '@/lib/chess/squares'
import type { Color, PieceType, Square } from '@/lib/chess/types'

const props = defineProps<{
  /** The square the pawn is promoting on. The choices are stacked from it towards the centre. */
  square: Square
  color: Color
}>()

const emit = defineEmits<{
  choose: [type: PieceType]
  cancel: []
}>()

const PROMOTION_TYPES: readonly PieceType[] = ['Q', 'R', 'B', 'N']

const choices = computed(() =>
  PROMOTION_TYPES.map((type, index) => ({ type, square: choiceSquare(index) })),
)

function choiceSquare(index: number): Square {
  const rankIndex = props.color === 'w' ? 7 - index : index
  return makeSquare(fileOf(props.square), RANKS[rankIndex]!)
}
</script>

<template>
  <div class="backdrop" @pointerdown.stop="emit('cancel')">
    <button
      v-for="choice in choices"
      :key="choice.type"
      class="choice"
      :style="{ transform: squareTransform(choice.square) }"
      @pointerdown.stop="emit('choose', choice.type)"
    >
      <img :src="pieceImage(color, choice.type)" :alt="choice.type" draggable="false" />
    </button>
  </div>
</template>

<style scoped>
.backdrop {
  position: absolute;
  inset: 0;
  z-index: 20;
  background: rgb(0 0 0 / 0.4);
}

.choice {
  position: absolute;
  top: 0;
  left: 0;
  width: 12.5%;
  height: 12.5%;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: #f5f5f5;
  cursor: pointer;
}

.choice:hover {
  background: #ffd36b;
}

.choice img {
  width: 100%;
  height: 100%;
}
</style>
