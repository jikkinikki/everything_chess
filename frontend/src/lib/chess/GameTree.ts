import { resolveLine } from './rules'
import type { ChessMove, MoveRequest } from './types'

/**
 * A line of moves. The main line is the game itself. Every other line is a branch: it leaves another
 * line after that line's first `startPly` moves and goes on with moves of its own, without gaps.
 * A branch does not have to go on to the end of the game.
 */
export interface Line {
  /** The line this one branches off, or null for the main line. */
  readonly parent: Line | null
  /** How many moves of the parent line come before this line's own moves. 0 for the main line. */
  readonly startPly: number
  /** This line's own moves: the first one is the move at ply startPly + 1. */
  readonly moves: ChessMove[]
}

/**
 * A game and every branch explored from it. Explored branches are kept, so going back to a move that
 * was explored before leads into the same branch instead of making a new one.
 */
export class GameTree {
  readonly startFen: string
  readonly mainLine: Line
  private readonly branches: Line[] = []

  constructor(startFen: string, mainLineMoves: readonly ChessMove[]) {
    this.startFen = startFen
    this.mainLine = { parent: null, startPly: 0, moves: [...mainLineMoves] }
  }

  /** Every move from the start of the game to the end of the line. */
  movesOf(line: Line): ChessMove[] {
    if (!line.parent) return [...line.moves]
    return [...this.movesOf(line.parent).slice(0, line.startPly), ...line.moves]
  }

  /** How many moves the line shares with the main line. */
  pliesOnMainLine(line: Line): number {
    let current = line
    while (current.parent && current.parent !== this.mainLine) current = current.parent
    return current.parent ? current.startPly : current.moves.length
  }

  /**
   * Plays the requested moves one after another from the position after `fromPly` moves of `line`,
   * and returns a line that holds all of them. Moves a line already has are followed, not copied.
   * The first move no line has extends `line`'s branch if that branch ends right there, and otherwise
   * starts a new branch. The main line is never changed.
   *
   * An illegal move cuts the requests short there. Returns null if the first one is illegal.
   */
  play(line: Line, fromPly: number, requests: readonly MoveRequest[]): Line | null {
    const movesBefore = this.movesOf(line).slice(0, fromPly)
    const moves = resolveLine(this.startFen, movesBefore, requests)
    if (moves.length === 0) return null

    let current = line
    const movesSoFar = [...movesBefore]
    for (const [index, move] of moves.entries()) {
      movesSoFar.push(move)
      const existing = this.lineOwning(movesSoFar)
      if (!existing) return this.addMoves(current, movesSoFar.length - 1, moves.slice(index))
      current = existing
    }
    return current
  }

  /** Puts the moves after the first `ply` moves of `line`: at the end of its branch, or in a new one. */
  private addMoves(line: Line, ply: number, moves: ChessMove[]): Line {
    if (line !== this.mainLine && this.movesOf(line).length === ply) {
      line.moves.push(...moves)
      return line
    }
    const branch: Line = { parent: line, startPly: ply, moves }
    this.branches.push(branch)
    return branch
  }

  /** The line whose own moves include the last of `moves`, reached by exactly those moves. */
  private lineOwning(moves: readonly ChessMove[]): Line | null {
    const ply = moves.length
    for (const line of [this.mainLine, ...this.branches]) {
      const ownsPly = line.startPly < ply && ply <= line.startPly + line.moves.length
      if (ownsPly && startsWith(this.movesOf(line), moves)) return line
    }
    return null
  }
}

function startsWith(line: readonly ChessMove[], moves: readonly ChessMove[]): boolean {
  return moves.every((move, index) => line[index]?.san === move.san)
}
