import { onScopeDispose, ref, shallowReactive, watch } from 'vue'
import type { MoveRequest } from '@/lib/chess/types'
import { StockfishEngine } from '@/lib/engine/StockfishEngine'
import { connectToStockfishWorker } from '@/lib/engine/stockfishWorker'
import type { EngineUpdate, Evaluation } from '@/lib/engine/types'

/** How deep findBestLine searches by default: deep enough to rely on, and quick. */
const BEST_LINE_DEPTH = 12

interface KnownLine {
  depth: number
  moves: MoveRequest[]
}

/** What a search that went all the way to the full depth found. */
export interface FullAnalysis {
  evaluation: Evaluation
  /** Null if the position is already over. */
  bestMove: MoveRequest | null
}

export interface EngineEvaluationOptions {
  /**
   * Another position to analyse to the full depth once the position on screen is done, unless it
   * already has been. Lets its analysis come in without slowing the evaluation on screen.
   */
  alsoAnalyse?: () => string | null
}

/**
 * Evaluates whatever position `fen` returns, re-evaluating each time it changes.
 * The engine runs in a Web Worker and is shut down when the component using this is unmounted.
 */
export function useEngineEvaluation(fen: () => string, maxDepth: number, options: EngineEvaluationOptions = {}) {
  const evaluation = ref<Evaluation | null>(null)
  const depth = ref(0)
  const isThinking = ref(false)
  /** The position the evaluation on screen is for. */
  const evaluatedFen = ref<string | null>(null)

  /**
   * The best line from the deepest search of each position so far, by FEN. Kept so that a position
   * seen before needs no new search.
   */
  const linesByFen = shallowReactive(new Map<string, KnownLine>())

  /** The result of each position whose search finished at the full depth, by FEN. */
  const fullAnalysesByFen = shallowReactive(new Map<string, FullAnalysis>())

  const engine = new StockfishEngine(connectToStockfishWorker())

  watch(fen, startEvaluation, { immediate: true })
  onScopeDispose(() => engine.close())

  function startEvaluation(currentFen: string): void {
    evaluatedFen.value = currentFen
    depth.value = 0
    isThinking.value = true
    search(currentFen, maxDepth, {
      onUpdate: (update) => showUpdate(update),
      onDone: finishEvaluation,
    })
  }

  /** The previous evaluation stays on screen until the new search reports, so the bar does not jump. */
  function showUpdate(update: EngineUpdate): void {
    evaluation.value = update.evaluation
    depth.value = update.depth
  }

  function finishEvaluation(): void {
    isThinking.value = false
    const otherFen = options.alsoAnalyse?.()
    if (otherFen && !fullAnalysesByFen.has(otherFen)) void searchAside(otherFen, maxDepth)
  }

  /**
   * Starts a search that records what it finds: the best line as it deepens, and the final result
   * if it finishes at the full depth. The last exact score a search reports is its result, even when
   * the engine reported no exact score at the very last depth.
   */
  function search(
    positionFen: string,
    searchDepth: number,
    handlers: { onUpdate?: (update: EngineUpdate) => void; onDone?: () => void; onCancelled?: () => void },
  ): void {
    let lastUpdate: EngineUpdate | null = null
    engine.evaluate({
      fen: positionFen,
      depth: searchDepth,
      onUpdate: (update) => {
        lastUpdate = update
        rememberLine(positionFen, update)
        handlers.onUpdate?.(update)
      },
      onDone: () => {
        if (lastUpdate && searchDepth >= maxDepth) {
          fullAnalysesByFen.set(positionFen, {
            evaluation: lastUpdate.evaluation,
            bestMove: lastUpdate.bestLine[0] ?? null,
          })
        }
        handlers.onDone?.()
      },
      onCancelled: handlers.onCancelled,
    })
  }

  function rememberLine(searchedFen: string, update: EngineUpdate): void {
    if (update.bestLine.length === 0) return
    const known = linesByFen.get(searchedFen)
    if (!known || update.depth >= known.depth) {
      linesByFen.set(searchedFen, { depth: update.depth, moves: update.bestLine })
    }
  }

  function knownLine(positionFen: string): MoveRequest[] | null {
    return linesByFen.get(positionFen)?.moves ?? null
  }

  /** What a full-depth search of the position found, or null until one has finished. Reactive. */
  function fullAnalysis(positionFen: string): FullAnalysis | null {
    return fullAnalysesByFen.get(positionFen) ?? null
  }

  /**
   * The engine's best line for any position, from a search at least minDepth deep: one done before,
   * the running one once it gets there, or a search of its own, after which the position on screen
   * is evaluated again. Resolves to null if the position has no moves.
   */
  function findBestLine(positionFen: string, minDepth = BEST_LINE_DEPTH): Promise<MoveRequest[] | null> {
    const known = linesByFen.get(positionFen)
    if (known && known.depth >= minDepth) return Promise.resolve(known.moves)
    if (positionFen === evaluatedFen.value && isThinking.value) return waitForEvaluation(positionFen, minDepth)
    return searchAside(positionFen, minDepth)
  }

  /** Resolves when the running search reaches minDepth, ends, or makes way for another position. */
  function waitForEvaluation(positionFen: string, minDepth: number): Promise<MoveRequest[] | null> {
    return new Promise((resolve) => {
      const stopWatching = watch(
        [() => linesByFen.get(positionFen)?.depth ?? 0, isThinking, evaluatedFen],
        ([lineDepth, thinking, currentFen]) => {
          if (lineDepth < minDepth && thinking && currentFen === positionFen) return
          stopWatching()
          resolve(knownLine(positionFen))
        },
      )
    })
  }

  /** Searches a position other than the one on screen, then goes back to the one on screen if needed. */
  function searchAside(positionFen: string, searchDepth: number): Promise<MoveRequest[] | null> {
    return new Promise((resolve) => {
      search(positionFen, searchDepth, {
        onDone: () => {
          resolve(knownLine(positionFen))
          if (isThinking.value) startEvaluation(fen()) // The search this one interrupted.
        },
        onCancelled: () => resolve(knownLine(positionFen)),
      })
    })
  }

  return { evaluation, depth, isThinking, findBestLine, fullAnalysis }
}
