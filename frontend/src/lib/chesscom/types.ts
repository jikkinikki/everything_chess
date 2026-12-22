// Shapes returned by the chess.com Published-Data API (https://www.chess.com/news/view/published-data-api).
// Only the fields this app reads are listed.

export interface ChessComArchiveList {
  /** One URL per month the player has games in, oldest first. */
  archives: string[]
}

export interface ChessComMonthlyArchive {
  games: ChessComGame[]
}

export interface ChessComGame {
  url: string
  pgn?: string
  /** Unix time in seconds. */
  end_time: number
  time_control: string
  time_class?: string
  /** "chess" for standard chess; otherwise a variant such as "chess960". */
  rules: string
  white: ChessComPlayerInGame
  black: ChessComPlayerInGame
}

export interface ChessComPlayerInGame {
  username: string
  rating: number
  /** "win", or how the player lost or drew, e.g. "checkmated", "resigned", "agreed". */
  result: string
}
