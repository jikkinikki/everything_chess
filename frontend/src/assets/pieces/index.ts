import type { Color, PieceType } from '@/lib/chess/types'

export function pieceImage(color: Color, type: PieceType): string {
  return new URL(`./${color}${type}.svg`, import.meta.url).href
}
