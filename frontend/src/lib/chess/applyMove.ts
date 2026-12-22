import { fileOf, makeSquare, rankOf } from './squares'
import type { ChessMove, PieceType, Position, Square } from './types'

interface SimpleMove {
  from: Square
  to: Square
}

/** Returns the position after the move. The original position is not changed. */
export function applyMove(position: Position, move: ChessMove): Position {
  const withoutCaptured = removeCapturedPiece(position, move)
  const withPieceMoved = movePiece(withoutCaptured, move, move.promotion)
  return moveCastlingRook(withPieceMoved, move)
}

function removeCapturedPiece(position: Position, move: ChessMove): Position {
  const capturedSquare = capturedSquareOf(move)
  return position.filter((piece) => piece.square !== capturedSquare)
}

/** En passant captures the pawn beside the moving pawn, not the pawn on the target square. */
function capturedSquareOf(move: ChessMove): Square {
  if (move.kind === 'enPassant') return makeSquare(fileOf(move.to), rankOf(move.from))
  return move.to
}

function movePiece(position: Position, move: SimpleMove, promotion?: PieceType): Position {
  return position.map((piece) =>
    piece.square === move.from
      ? { ...piece, square: move.to, type: promotion ?? piece.type }
      : piece,
  )
}

function moveCastlingRook(position: Position, move: ChessMove): Position {
  const rookMove = castlingRookMoveOf(move)
  return rookMove ? movePiece(position, rookMove) : position
}

function castlingRookMoveOf(move: ChessMove): SimpleMove | null {
  const rank = rankOf(move.from)
  if (move.kind === 'kingsideCastle') return { from: makeSquare('h', rank), to: makeSquare('f', rank) }
  if (move.kind === 'queensideCastle') return { from: makeSquare('a', rank), to: makeSquare('d', rank) }
  return null
}
