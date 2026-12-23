<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { pieceImage } from '@/assets/pieces'
import PromotionPicker from '@/components/PromotionPicker.vue'
import { useBoardInteraction } from '@/composables/useBoardInteraction'
import { BOARD_SQUARES, pointTransform, squareTransform } from '@/lib/boardGeometry'
import { isLightSquare } from '@/lib/chess/squares'
import type { LegalMove, MoveRequest, Piece, Position, Square } from '@/lib/chess/types'

const props = withDefaults(
  defineProps<{
    position: Position
    /** The moves the user may make. Leave empty for a board that can only be looked at. */
    legalMoves?: readonly LegalMove[]
    smooth?: boolean
    /** Puts a star on this square, to mark the move that ended there as the best one. */
    bestMoveSquare?: Square | null
  }>(),
  { legalMoves: () => [], smooth: false, bestMoveSquare: null },
)

/** The board only reports the move. Whoever uses the board decides what happens with it. */
const emit = defineEmits<{
  move: [request: MoveRequest]
}>()

const boardElement = useTemplateRef<HTMLElement>('board')

const interaction = useBoardInteraction({
  boardElement,
  position: () => props.position,
  legalMoves: () => props.legalMoves,
  onMove: (request) => emit('move', request),
})

const { selectedSquare, movesFromSelected, drag, isDragging, hoveredSquare, pendingPromotion } = interaction

const promotingColor = computed(() => {
  const from = pendingPromotion.value?.from
  return props.position.find((piece) => piece.square === from)?.color ?? 'w'
})

function squareClasses(square: Square) {
  return {
    light: isLightSquare(square),
    dark: !isLightSquare(square),
    selected: square === selectedSquare.value,
    hovered: square === hoveredSquare.value,
  }
}

/** 'dot' for a quiet move, 'ring' for a capture, null if the selected piece cannot go there. */
function targetMarker(square: Square): 'dot' | 'ring' | null {
  const move = movesFromSelected.value.find((legalMove) => legalMove.to === square)
  if (!move) return null
  return move.isCapture ? 'ring' : 'dot'
}

function isBeingDragged(piece: Piece): boolean {
  return isDragging.value && drag.value?.from === piece.square
}

function pieceTransform(piece: Piece): string {
  if (isBeingDragged(piece) && drag.value) return pointTransform(drag.value.point, drag.value.squareSize)
  return squareTransform(piece.square)
}
</script>

<template>
  <div
    ref="board"
    class="board"
    :class="{ dragging: isDragging }"
    @pointerdown="interaction.onPointerDown"
    @pointermove="interaction.onPointerMove"
    @pointerup="interaction.onPointerUp"
    @pointercancel="interaction.onPointerUp"
  >
    <div v-for="square in BOARD_SQUARES" :key="square" class="square" :class="squareClasses(square)">
      <span v-if="targetMarker(square)" class="marker" :class="targetMarker(square)" />
      <span v-if="square === bestMoveSquare" class="best-move-badge" title="Best move">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />
        </svg>
      </span>
    </div>

    <img
      v-for="piece in position"
      :key="piece.id"
      class="piece"
      :class="{ smooth, lifted: isBeingDragged(piece) }"
      :src="pieceImage(piece.color, piece.type)"
      :alt="`${piece.color}${piece.type}`"
      :style="{ transform: pieceTransform(piece) }"
      draggable="false"
    />

    <PromotionPicker
      v-if="pendingPromotion"
      :square="pendingPromotion.to"
      :color="promotingColor"
      @choose="interaction.choosePromotion"
      @cancel="interaction.cancelPromotion"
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
  touch-action: none;
  user-select: none;
}

.board.dragging {
  cursor: grabbing;
}

.square {
  position: relative;
}

.square.light {
  background: #f0d9b5;
}

.square.dark {
  background: #b58863;
}

.square.selected {
  box-shadow: inset 0 0 0 100vmax rgb(255 255 0 / 0.4);
}

.square.hovered {
  box-shadow: inset 0 0 0 4px rgb(255 255 255 / 0.7);
}

.marker {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.marker.dot {
  background: radial-gradient(circle, rgb(0 0 0 / 0.25) 0 16%, transparent 17%);
}

.marker.ring {
  background: radial-gradient(circle, transparent 0 62%, rgb(0 0 0 / 0.25) 63% 72%, transparent 73%);
}

/* Sits on the corner of the square, above the piece. */
.best-move-badge {
  position: absolute;
  top: 3%;
  right: 3%;
  z-index: 5;
  display: flex;
  width: 32%;
  aspect-ratio: 1;
  padding: 4%;
  border-radius: 50%;
  background: #5c9e31;
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.4);
  box-sizing: border-box;
  pointer-events: none;
}

.best-move-badge svg {
  width: 100%;
  height: 100%;
  fill: #fff;
}

.piece {
  position: absolute;
  top: 0;
  left: 0;
  width: 12.5%;
  height: 12.5%;
  pointer-events: none;
}

.piece.smooth {
  transition: transform 0.25s ease;
}

.piece.lifted {
  z-index: 10;
  transition: none;
}
</style>
