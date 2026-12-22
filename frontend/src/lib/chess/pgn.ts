import { Chess } from 'chess.js'
import { toChessMove } from './rules'
import type { ChessMove } from './types'

export interface ParsedPgn {
  startFen: string
  moves: ChessMove[]
}

/** Reads a PGN into its starting position and its list of moves. Throws on illegal moves. */
export function parsePgn(pgn: string): ParsedPgn {
  const chess = new Chess()
  chess.loadPgn(pgn)
  const history = chess.history({ verbose: true })

  return {
    startFen: history[0]?.before ?? chess.fen(),
    moves: history.map(toChessMove),
  }
}
