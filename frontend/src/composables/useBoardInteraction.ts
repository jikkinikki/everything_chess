import { computed, ref, watch, type Ref } from 'vue'
import { squareAtPoint, type Point } from '@/lib/boardGeometry'
import type { LegalMove, MoveRequest, PieceType, Position, Square } from '@/lib/chess/types'

interface BoardInteractionOptions {
  boardElement: Ref<HTMLElement | null>
  position: () => Position
  legalMoves: () => readonly LegalMove[]
  onMove: (request: MoveRequest) => void
}

interface DragState {
  from: Square
  point: Point
  startPoint: Point
  squareSize: number
  /** Set once the pointer has moved far enough to count as a drag, and stays set. */
  hasMoved: boolean
  /** The piece was already selected before this press, so releasing on it again deselects it. */
  wasSelected: boolean
}

export interface PendingPromotion {
  from: Square
  to: Square
}

/** Pointer movement (in pixels) before a press counts as a drag instead of a click. */
const DRAG_THRESHOLD = 4

/**
 * Selecting, dragging and dropping pieces. Knows nothing about chess rules:
 * it only offers the moves it is given and reports the one the user picks.
 */
export function useBoardInteraction(options: BoardInteractionOptions) {
  const selectedSquare = ref<Square | null>(null)
  const drag = ref<DragState | null>(null)
  const pendingPromotion = ref<PendingPromotion | null>(null)

  const movesFromSelected = computed(() =>
    options.legalMoves().filter((move) => move.from === selectedSquare.value),
  )

  const isDragging = computed(() => drag.value?.hasMoved ?? false)

  const hoveredSquare = computed(() =>
    drag.value?.hasMoved ? squareAtPoint(drag.value.point, drag.value.squareSize * 8) : null,
  )

  watch(options.position, clearSelection)

  function onPointerDown(event: PointerEvent): void {
    if (event.button !== 0) return
    const square = squareUnderPointer(event)

    if (square && isTargetOfSelected(square)) {
      tryMove(selectedSquare.value!, square)
    } else if (square && hasLegalMoves(square)) {
      startDrag(event, square)
    } else {
      clearSelection()
    }
  }

  function onPointerMove(event: PointerEvent): void {
    if (!drag.value) return
    drag.value.point = pointerPoint(event)
    if (!drag.value.hasMoved) drag.value.hasMoved = hasPassedThreshold(drag.value)
  }

  function onPointerUp(event: PointerEvent): void {
    if (!drag.value) return
    const { from, wasSelected } = drag.value
    drag.value = null
    const dropSquare = squareUnderPointer(event)

    if (dropSquare === from) {
      if (wasSelected) clearSelection()
    } else if (dropSquare && isTargetOfSelected(dropSquare)) {
      tryMove(from, dropSquare)
    } else {
      clearSelection()
    }
  }

  function choosePromotion(type: PieceType): void {
    const promotion = pendingPromotion.value
    if (!promotion) return
    pendingPromotion.value = null
    options.onMove({ from: promotion.from, to: promotion.to, promotion: type })
  }

  function cancelPromotion(): void {
    pendingPromotion.value = null
  }

  function startDrag(event: PointerEvent, square: Square): void {
    const point = pointerPoint(event)
    drag.value = {
      from: square,
      point,
      startPoint: point,
      squareSize: boardRect().width / 8,
      hasMoved: false,
      wasSelected: selectedSquare.value === square,
    }
    selectedSquare.value = square
    options.boardElement.value?.setPointerCapture(event.pointerId)
    event.preventDefault()
  }

  function tryMove(from: Square, to: Square): void {
    const matchingMoves = options.legalMoves().filter((move) => move.from === from && move.to === to)
    if (matchingMoves.length === 0) return
    clearSelection()

    if (matchingMoves.some((move) => move.promotion)) {
      pendingPromotion.value = { from, to }
    } else {
      options.onMove({ from, to })
    }
  }

  function clearSelection(): void {
    selectedSquare.value = null
    drag.value = null
  }

  function hasLegalMoves(square: Square): boolean {
    return options.legalMoves().some((move) => move.from === square)
  }

  function isTargetOfSelected(square: Square): boolean {
    return movesFromSelected.value.some((move) => move.to === square)
  }

  function squareUnderPointer(event: PointerEvent): Square | null {
    return squareAtPoint(pointerPoint(event), boardRect().width)
  }

  function pointerPoint(event: PointerEvent): Point {
    const rect = boardRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  function boardRect(): DOMRect {
    return options.boardElement.value?.getBoundingClientRect() ?? new DOMRect()
  }

  return {
    selectedSquare,
    movesFromSelected,
    drag,
    isDragging,
    hoveredSquare,
    pendingPromotion,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    choosePromotion,
    cancelPromotion,
  }
}

function hasPassedThreshold(drag: DragState): boolean {
  const distance = Math.hypot(drag.point.x - drag.startPoint.x, drag.point.y - drag.startPoint.y)
  return distance > DRAG_THRESHOLD
}
