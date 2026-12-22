import { FILES, RANKS, makeSquare } from './squares'
import type { Color, Piece, PieceType, Position, Rank, Square } from './types'

export const STANDARD_START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

const PIECE_TYPES: readonly string[] = ['K', 'Q', 'R', 'B', 'N', 'P']

export function positionFromFen(fen: string): Position {
  const rows = piecePlacementOf(fen).split('/')
  return rows.flatMap((row, rowIndex) => piecesInRow(row, rankOfRow(rowIndex)))
}

export function sideToMoveOf(fen: string): Color {
  return fen.split(' ')[1] === 'b' ? 'b' : 'w'
}

export function fullmoveNumberOf(fen: string): number {
  return Number(fen.split(' ')[5] ?? 1)
}

function piecePlacementOf(fen: string): string {
  return fen.split(' ')[0] ?? ''
}

/** FEN lists rank 8 first, so row 0 is rank 8. */
function rankOfRow(rowIndex: number): Rank {
  const rank = RANKS[7 - rowIndex]
  if (!rank) throw new Error(`FEN has too many rows (row ${rowIndex + 1})`)
  return rank
}

function piecesInRow(row: string, rank: Rank): Piece[] {
  const pieces: Piece[] = []
  let fileIndex = 0

  for (const char of row) {
    if (isDigit(char)) {
      fileIndex += Number(char)
      continue
    }
    pieces.push(createPiece(char, squareAt(fileIndex, rank)))
    fileIndex++
  }

  return pieces
}

function squareAt(fileIndex: number, rank: Rank): Square {
  const file = FILES[fileIndex]
  if (!file) throw new Error(`FEN row for rank ${rank} has more than 8 squares`)
  return makeSquare(file, rank)
}

function createPiece(fenChar: string, square: Square): Piece {
  const color: Color = fenChar === fenChar.toUpperCase() ? 'w' : 'b'
  const type = toPieceType(fenChar)
  return { id: `${color}${type}-${square}`, color, type, square }
}

function toPieceType(fenChar: string): PieceType {
  const type = fenChar.toUpperCase()
  if (!PIECE_TYPES.includes(type)) throw new Error(`Unknown piece in FEN: "${fenChar}"`)
  return type as PieceType
}

function isDigit(char: string): boolean {
  return char >= '0' && char <= '9'
}
