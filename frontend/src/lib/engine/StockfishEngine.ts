import { sideToMoveOf } from '../chess/fen'
import type { EngineConnection, EngineUpdate } from './types'
import { isBestMoveLine, isUciOkLine, parseInfoLine } from './uci'

export interface SearchRequest {
  fen: string
  depth: number
  /** Called each time the engine finishes a deeper search. */
  onUpdate: (update: EngineUpdate) => void
  onDone?: () => void
  /** Called instead of onDone when a newer search, or stop(), cut this one short or kept it from starting. */
  onCancelled?: () => void
}

interface ActiveSearch extends SearchRequest {
  /** A newer search was requested; the engine is still winding this one down. */
  cancelled: boolean
}

/**
 * Talks UCI to a Stockfish engine. One search runs at a time: asking for a new one stops the
 * current search, and once the engine has stopped, only the newest request is started.
 */
export class StockfishEngine {
  private readonly connection: EngineConnection
  private isReady = false
  private activeSearch: ActiveSearch | null = null
  private pendingSearch: SearchRequest | null = null

  constructor(connection: EngineConnection) {
    this.connection = connection
    connection.onLine((line) => this.handleLine(line))
    connection.send('uci')
  }

  evaluate(request: SearchRequest): void {
    this.pendingSearch?.onCancelled?.()
    this.pendingSearch = request
    if (this.activeSearch) this.stopActiveSearch()
    else this.startPendingSearch()
  }

  stop(): void {
    this.pendingSearch?.onCancelled?.()
    this.pendingSearch = null
    if (this.activeSearch) this.stopActiveSearch()
  }

  close(): void {
    this.connection.close()
  }

  private handleLine(line: string): void {
    if (isUciOkLine(line)) this.handleReady()
    else if (isBestMoveLine(line)) this.handleSearchFinished()
    else this.handleInfo(line)
  }

  private handleReady(): void {
    this.isReady = true
    this.startPendingSearch()
  }

  private handleSearchFinished(): void {
    const finishedSearch = this.activeSearch
    this.activeSearch = null
    if (finishedSearch?.cancelled) finishedSearch.onCancelled?.()
    else finishedSearch?.onDone?.()
    this.startPendingSearch()
  }

  private handleInfo(line: string): void {
    const search = this.activeSearch
    if (!search || search.cancelled) return
    const update = parseInfoLine(line, sideToMoveOf(search.fen))
    if (update) search.onUpdate(update)
  }

  private startPendingSearch(): void {
    const request = this.pendingSearch
    if (!request || !this.isReady || this.activeSearch) return

    this.pendingSearch = null
    this.activeSearch = { ...request, cancelled: false }
    this.connection.send(`position fen ${request.fen}`)
    this.connection.send(`go depth ${request.depth}`)
  }

  private stopActiveSearch(): void {
    if (this.activeSearch) this.activeSearch.cancelled = true
    this.connection.send('stop')
  }
}
