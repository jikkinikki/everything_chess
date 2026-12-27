import type { Color } from '../chess/types'
import type { Evaluation } from './types'

// Grades a move by how much of the mover's chance of winning it gave away, as lichess does.
// Going by winning chances rather than pawns means dropping two pawns matters in an equal position,
// but hardly at all when eight pawns up.

export type MoveQuality = 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder'

/**
 * The smallest drop in winning chance, in percentage points, for each grade; worst first.
 * A move cannot really do better than the evaluation before it, which already assumes the best move,
 * so "good" means it gave away little. A small rise is the deeper search seeing more; that is good too.
 */
const GRADES: readonly { quality: Exclude<MoveQuality, 'best'>; minDrop: number }[] = [
  { quality: 'blunder', minDrop: 30 },
  { quality: 'mistake', minDrop: 20 },
  { quality: 'inaccuracy', minDrop: 10 },
  { quality: 'good', minDrop: -Infinity },
]

/** From lichess's fit of how often an advantage in centipawns wins games. */
const WIN_CHANCE_SCALE = 0.00368208
/** Beyond this, a bigger advantage does not make a win noticeably likelier. */
const MAX_CENTIPAWNS = 1000

/** The chance, from 0 to 100, that the given side wins from an evaluation. A forced mate is certain. */
export function winChance(evaluation: Evaluation, color: Color): number {
  if (evaluation.kind === 'mate') return evaluation.winner === color ? 100 : 0
  const forWhite = Math.max(-MAX_CENTIPAWNS, Math.min(MAX_CENTIPAWNS, evaluation.value))
  const centipawns = color === 'w' ? forWhite : -forWhite
  return 50 + 50 * (2 / (1 + Math.exp(-WIN_CHANCE_SCALE * centipawns)) - 1)
}

/**
 * How good a move that is not the engine's best was, from the evaluations before and after it,
 * both from searches to the same depth.
 */
export function gradeMove(before: Evaluation, after: Evaluation, mover: Color): Exclude<MoveQuality, 'best'> {
  const drop = winChance(before, mover) - winChance(after, mover)
  return GRADES.find((grade) => drop >= grade.minDrop)!.quality
}
