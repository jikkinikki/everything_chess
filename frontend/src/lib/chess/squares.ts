import type { File, Rank, Square } from './types'

export const FILES: readonly File[] = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
export const RANKS: readonly Rank[] = ['1', '2', '3', '4', '5', '6', '7', '8']

export function makeSquare(file: File, rank: Rank): Square {
  return `${file}${rank}`
}

export function fileOf(square: Square): File {
  return square[0] as File
}

export function rankOf(square: Square): Rank {
  return square[1] as Rank
}

/** 0 for the a-file, 7 for the h-file. */
export function fileIndexOf(square: Square): number {
  return FILES.indexOf(fileOf(square))
}

/** 0 for rank 1, 7 for rank 8. */
export function rankIndexOf(square: Square): number {
  return RANKS.indexOf(rankOf(square))
}

export function isLightSquare(square: Square): boolean {
  return (fileIndexOf(square) + rankIndexOf(square)) % 2 === 1
}
