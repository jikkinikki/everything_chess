import type { Color } from '../chess/types'
import type { EngineUpdate, Evaluation } from './types'

// Reads the lines a UCI engine prints. Engines score from the side to move's point of view;
// everything returned here is turned around to white's point of view.

export function isUciOkLine(line: string): boolean {
  return line.trim() === 'uciok'
}

export function isBestMoveLine(line: string): boolean {
  return line.startsWith('bestmove')
}

/** Returns the depth and score from an "info" line, or null if the line has no exact score. */
export function parseInfoLine(line: string, sideToMove: Color): EngineUpdate | null {
  if (!line.startsWith('info ')) return null
  const tokens = line.trim().split(/\s+/)
  const depth = numberAfter(tokens, 'depth')
  const evaluation = evaluationOf(tokens, sideToMove)
  if (depth === null || !evaluation) return null
  return { depth, evaluation }
}

function evaluationOf(tokens: string[], sideToMove: Color): Evaluation | null {
  if (tokens.includes('lowerbound') || tokens.includes('upperbound')) return null
  const scoreIndex = tokens.indexOf('score')
  if (scoreIndex === -1) return null

  const scoreType = tokens[scoreIndex + 1]
  const scoreValue = Number(tokens[scoreIndex + 2])
  if (Number.isNaN(scoreValue)) return null

  if (scoreType === 'cp') return centipawnsForWhite(scoreValue, sideToMove)
  if (scoreType === 'mate') return mateForWhite(scoreValue, sideToMove)
  return null
}

function centipawnsForWhite(centipawns: number, sideToMove: Color): Evaluation {
  return { kind: 'centipawns', value: sideToMove === 'w' ? centipawns : -centipawns }
}

/** "mate N": positive N means the side to move mates, zero or negative means it gets mated. */
function mateForWhite(movesToMate: number, sideToMove: Color): Evaluation {
  const winner = movesToMate > 0 ? sideToMove : opponentOf(sideToMove)
  return { kind: 'mate', winner, inMoves: Math.abs(movesToMate) }
}

function opponentOf(color: Color): Color {
  return color === 'w' ? 'b' : 'w'
}

function numberAfter(tokens: string[], key: string): number | null {
  const index = tokens.indexOf(key)
  if (index === -1) return null
  const value = Number(tokens[index + 1])
  return Number.isNaN(value) ? null : value
}
