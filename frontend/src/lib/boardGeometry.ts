import { FILES, RANKS, fileIndexOf, makeSquare, rankIndexOf } from './chess/squares'
import type { Square } from './chess/types'

// Converts between squares and where they sit on screen. White is at the bottom.

export interface Point {
  x: number
  y: number
}

/** Squares in reading order: rank 8 at the top, a-file on the left. */
export const BOARD_SQUARES: readonly Square[] = [...RANKS]
  .reverse()
  .flatMap((rank) => FILES.map((file) => makeSquare(file, rank)))

export function columnOf(square: Square): number {
  return fileIndexOf(square)
}

/** 0 is the top row (rank 8). */
export function rowOf(square: Square): number {
  return 7 - rankIndexOf(square)
}

/** CSS transform for an element one square in size, placing it on the given square. */
export function squareTransform(square: Square): string {
  return `translate(${columnOf(square) * 100}%, ${rowOf(square) * 100}%)`
}

/** CSS transform for an element one square in size, centring it on a point in pixels. */
export function pointTransform(point: Point, squareSize: number): string {
  return `translate(${point.x - squareSize / 2}px, ${point.y - squareSize / 2}px)`
}

/** The square under a point measured from the board's top-left corner, or null if it is off the board. */
export function squareAtPoint(point: Point, boardSize: number): Square | null {
  const column = Math.floor((point.x / boardSize) * 8)
  const row = Math.floor((point.y / boardSize) * 8)
  const file = FILES[column]
  const rank = RANKS[7 - row]
  return file && rank ? makeSquare(file, rank) : null
}
