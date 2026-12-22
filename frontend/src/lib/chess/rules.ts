import { Chess, type Move, type PieceSymbol } from 'chess.js'
import { fullmoveNumberOf } from './fen'
import type { ChessMove, LegalMove, MoveKind, MoveRequest, PieceType } from './types'

// chess.js is the rules engine here: it handles check, pins, castling rights, en passant and promotion.
// Everything outside this file and pgn.ts works with our own types.

export function fenAfter(startFen: string, movesPlayed: readonly ChessMove[]): string {
  return replay(startFen, movesPlayed).fen()
}

export function legalMovesAfter(startFen: string, movesPlayed: readonly ChessMove[]): LegalMove[] {
  return replay(startFen, movesPlayed).moves({ verbose: true }).map(toLegalMove)
}

/** Returns the full move if the request is legal in the position after movesPlayed, otherwise null. */
export function resolveMove(
  startFen: string,
  movesPlayed: readonly ChessMove[],
  request: MoveRequest,
): ChessMove | null {
  const chess = replay(startFen, movesPlayed)
  try {
    return toChessMove(chess.move(toChessJsRequest(request)))
  } catch {
    return null
  }
}

export function toChessMove(move: Move): ChessMove {
  return {
    san: move.san,
    moveNumber: fullmoveNumberOf(move.before),
    color: move.color,
    from: move.from,
    to: move.to,
    kind: moveKindOf(move),
    ...(move.promotion && { promotion: toPieceType(move.promotion) }),
  }
}

function replay(startFen: string, movesPlayed: readonly ChessMove[]): Chess {
  const chess = new Chess(startFen)
  for (const move of movesPlayed) chess.move(move.san)
  return chess
}

function toLegalMove(move: Move): LegalMove {
  return {
    from: move.from,
    to: move.to,
    isCapture: move.isCapture() || move.isEnPassant(),
    ...(move.promotion && { promotion: toPieceType(move.promotion) }),
  }
}

function toChessJsRequest(request: MoveRequest) {
  return {
    from: request.from,
    to: request.to,
    ...(request.promotion && { promotion: request.promotion.toLowerCase() }),
  }
}

function moveKindOf(move: Move): MoveKind {
  if (move.isKingsideCastle()) return 'kingsideCastle'
  if (move.isQueensideCastle()) return 'queensideCastle'
  if (move.isEnPassant()) return 'enPassant'
  return 'normal'
}

function toPieceType(symbol: PieceSymbol): PieceType {
  return symbol.toUpperCase() as PieceType
}
