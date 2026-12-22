import type { ChessComGame, ChessComPlayerInGame } from './types'

export type GameResult = '1-0' | '0-1' | '½-½'
export type Outcome = 'win' | 'loss' | 'draw'

export interface PlayerInGame {
  username: string
  rating: number
}

/** What the app needs to list a chess.com game and open it. */
export interface GameSummary {
  /** chess.com's id for the game, e.g. "live/123456789". */
  id: string
  url: string
  /** The month of the player's archive the game is in, e.g. "2026-11". */
  month: string
  pgn: string
  white: PlayerInGame
  black: PlayerInGame
  result: GameResult
  timeClass: string
  endedAt: Date
}

/** Our board and rules only handle standard chess, and a few games (e.g. aborted ones) have no PGN. */
export function canBeOpened(game: ChessComGame): game is ChessComGame & { pgn: string } {
  return game.rules === 'chess' && Boolean(game.pgn)
}

export function toGameSummary(game: ChessComGame & { pgn: string }, month: string): GameSummary {
  return {
    id: gameIdOf(game.url),
    url: game.url,
    month,
    pgn: game.pgn,
    white: toPlayerInGame(game.white),
    black: toPlayerInGame(game.black),
    result: resultOf(game),
    timeClass: game.time_class ?? game.time_control,
    endedAt: new Date(game.end_time * 1000),
  }
}

/** A game's URL ends in its kind and number: "https://www.chess.com/game/live/123456789" → "live/123456789". */
export function gameIdOf(url: string): string {
  return new URL(url).pathname.replace(/^\/(game\/)?/, '')
}

export function includesPlayer(game: GameSummary, username: string): boolean {
  return colorOf(game, username) !== null
}

/** How the game went for the given player, or null if they did not play in it. */
export function outcomeFor(game: GameSummary, username: string): Outcome | null {
  const color = colorOf(game, username)
  if (!color) return null
  if (game.result === '½-½') return 'draw'
  const whiteWon = game.result === '1-0'
  return whiteWon === (color === 'white') ? 'win' : 'loss'
}

export function newestFirst(a: GameSummary, b: GameSummary): number {
  return b.endedAt.getTime() - a.endedAt.getTime()
}

function colorOf(game: GameSummary, username: string): 'white' | 'black' | null {
  const name = username.toLowerCase()
  if (game.white.username.toLowerCase() === name) return 'white'
  if (game.black.username.toLowerCase() === name) return 'black'
  return null
}

function resultOf(game: ChessComGame): GameResult {
  if (game.white.result === 'win') return '1-0'
  if (game.black.result === 'win') return '0-1'
  return '½-½'
}

function toPlayerInGame(player: ChessComPlayerInGame): PlayerInGame {
  return { username: player.username, rating: player.rating }
}
