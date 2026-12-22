export type Color = 'w' | 'b'

export type PieceType = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P'

export type File = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h'
export type Rank = '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8'
export type Square = `${File}${Rank}`

export interface Piece {
  /** Stays the same for the whole game, so the board can animate the piece between squares. */
  id: string
  color: Color
  type: PieceType
  square: Square
}

/** Everything the board needs to draw one moment of the game. */
export type Position = readonly Piece[]

/** What the board asks for when the user moves a piece. */
export interface MoveRequest {
  from: Square
  to: Square
  promotion?: PieceType
}

/** A move the side to move is allowed to make. A pawn promotion appears once per promotion piece. */
export interface LegalMove extends MoveRequest {
  isCapture: boolean
}

export type MoveKind = 'normal' | 'kingsideCastle' | 'queensideCastle' | 'enPassant'

export interface ChessMove {
  san: string
  moveNumber: number
  color: Color
  from: Square
  to: Square
  kind: MoveKind
  promotion?: PieceType
}
