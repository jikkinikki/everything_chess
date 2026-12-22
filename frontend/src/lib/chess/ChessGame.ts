import { applyMove } from './applyMove'
import { STANDARD_START_FEN, positionFromFen } from './fen'
import { parsePgn } from './pgn'
import { fenAfter, legalMovesAfter, resolveLine, resolveMove } from './rules'
import type { ChessMove, Color, LegalMove, MoveRequest, Position } from './types'

/**
 * A game as PGN stores it: a starting board plus the moves played from it.
 * Positions are not stored; they are worked out by replaying the moves from the start.
 *
 * "Ply" means half-moves: ply 0 is the starting board, ply 1 is after white's first move, and so on.
 */
export class ChessGame {
  readonly startFen: string
  readonly startingPosition: Position
  readonly moves: readonly ChessMove[]
  currentPly: number

  constructor(startFen: string = STANDARD_START_FEN, moves: readonly ChessMove[] = [], currentPly = 0) {
    this.startFen = startFen
    this.startingPosition = positionFromFen(startFen)
    this.moves = moves
    this.currentPly = currentPly
  }

  static fromPgn(pgn: string): ChessGame {
    const { startFen, moves } = parsePgn(pgn)
    return new ChessGame(startFen, moves)
  }

  get lastPly(): number {
    return this.moves.length
  }

  get isAtLastPly(): boolean {
    return this.currentPly === this.lastPly
  }

  get movesPlayed(): readonly ChessMove[] {
    return this.moves.slice(0, this.currentPly)
  }

  get position(): Position {
    return this.positionAt(this.currentPly)
  }

  /** The full FEN at the current ply, including side to move, castling rights and en passant. */
  get fen(): string {
    return fenAfter(this.startFen, this.movesPlayed)
  }

  /** The moves the side to move can make at the current ply. */
  get legalMoves(): LegalMove[] {
    return legalMovesAfter(this.startFen, this.movesPlayed)
  }

  positionAt(ply: number): Position {
    const movesPlayed = this.moves.slice(0, ply)
    return movesPlayed.reduce((position, move) => applyMove(position, move), this.startingPosition)
  }

  /**
   * Returns a new game made of this game's moves up to the current ply, followed by the requested move.
   * Returns null if the move is illegal. This game is not changed, so it can be resumed later.
   */
  withMove(request: MoveRequest): ChessGame | null {
    const move = resolveMove(this.startFen, this.movesPlayed, request)
    if (!move) return null

    const moves = [...this.movesPlayed, move]
    return new ChessGame(this.startFen, moves, moves.length)
  }

  /**
   * Returns a new game made of this game's moves up to the current ply, followed by the given line.
   * It stands after the line's first move, so the rest of the line can be stepped through with next().
   * Returns null if the first move is illegal; a later illegal move cuts the line short there.
   */
  withLine(requests: readonly MoveRequest[]): ChessGame | null {
    const line = resolveLine(this.startFen, this.movesPlayed, requests)
    if (line.length === 0) return null

    return new ChessGame(this.startFen, [...this.movesPlayed, ...line], this.currentPly + 1)
  }

  goTo(ply: number): void {
    this.currentPly = Math.min(Math.max(ply, 0), this.lastPly)
  }

  /** Goes to the position right after the given move, e.g. goToMove(17, 'w') for white's 17th move. */
  goToMove(moveNumber: number, color: Color): void {
    const moveIndex = this.moves.findIndex((move) => move.moveNumber === moveNumber && move.color === color)
    if (moveIndex === -1) return
    this.goTo(moveIndex + 1)
  }

  next(): void {
    this.goTo(this.currentPly + 1)
  }

  previous(): void {
    this.goTo(this.currentPly - 1)
  }

  goToStart(): void {
    this.goTo(0)
  }

  goToEnd(): void {
    this.goTo(this.lastPly)
  }
}
