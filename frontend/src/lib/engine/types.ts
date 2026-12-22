import type { Color, MoveRequest } from '../chess/types'

/** Always from white's point of view. */
export type Evaluation =
  /** +100 means white is a pawn ahead. */
  | { kind: 'centipawns'; value: number }
  /** inMoves is 0 when the position is already checkmate. */
  | { kind: 'mate'; winner: Color; inMoves: number }

export interface EngineUpdate {
  depth: number
  evaluation: Evaluation
  /** The moves the engine expects both sides to play from here, its best move first. Can be empty. */
  bestLine: MoveRequest[]
}

/** A text line connection to a UCI engine, wherever it runs. */
export interface EngineConnection {
  send(command: string): void
  onLine(listener: (line: string) => void): void
  close(): void
}
