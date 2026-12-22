import type { Evaluation } from './types'

/** How quickly the bar fills as the advantage grows. Same curve lichess uses for win chances. */
const WIN_CHANCE_STEEPNESS = 0.00368208

/** How much of the bar is white, from 0 (black is winning) to 1 (white is winning). */
export function whiteShareOf(evaluation: Evaluation): number {
  if (evaluation.kind === 'mate') return evaluation.winner === 'w' ? 1 : 0
  return 1 / (1 + Math.exp(-WIN_CHANCE_STEEPNESS * evaluation.value))
}

/** e.g. "+1.3", "-0.4", "M3", "-M2", or "1-0" when the position is already checkmate. */
export function formatEvaluation(evaluation: Evaluation): string {
  if (evaluation.kind === 'mate') return formatMate(evaluation.winner === 'w', evaluation.inMoves)
  const pawns = evaluation.value / 100
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(1)}`
}

function formatMate(whiteWins: boolean, inMoves: number): string {
  if (inMoves === 0) return whiteWins ? '1-0' : '0-1'
  return `${whiteWins ? '' : '-'}M${inMoves}`
}
