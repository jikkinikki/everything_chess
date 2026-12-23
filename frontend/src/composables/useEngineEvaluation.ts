import { onScopeDispose, ref, shallowReactive, watch } from 'vue'
import type { MoveRequest } from '@/lib/chess/types'
import { StockfishEngine } from '@/lib/engine/StockfishEngine'
import { connectToStockfishWorker } from '@/lib/engine/stockfishWorker'
import type { EngineUpdate, Evaluation } from '@/lib/engine/types'

/** How deep a search must be to trust its best move: deep enough to rely on, and quick. */
const BEST_LINE_DEPTH = 12

interface KnownLine {
  depth: number
  moves: MoveRequest[]
}

export interface EngineEvaluationOptions {
  /**
   * Another position to search briefly once the position on screen is fully evaluated, unless its
   * best move is already known. Lets a trusted best move for it come in without slowing the evaluation.
   */
  alsoSearch?: () => string | null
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

  const engine = new StockfishEngine(connectToStockfishWorker())

  watch(fen, startEvaluation, { immediate: true })
  onScopeDispose(() => engine.close())

  function startEvaluation(currentFen: string): void {
    evaluatedFen.value = currentFen
    depth.value = 0
    isThinking.value = true
    engine.evaluate({
      fen: currentFen,
      depth: maxDepth,
      onUpdate: (update) => showUpdate(currentFen, update),
      onDone: finishEvaluation,
    })
  }

  /** The previous evaluation stays on screen until the new search reports, so the bar does not jump. */
  function showUpdate(searchedFen: string, update: EngineUpdate): void {
    evaluation.value = update.evaluation
    depth.value = update.depth
    rememberLine(searchedFen, update)
  }

  function finishEvaluation(): void {
    isThinking.value = false
    const otherFen = options.alsoSearch?.()
    if (otherFen && !trustedBestMove(otherFen)) void searchAside(otherFen, BEST_LINE_DEPTH)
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

  /** The engine's best move in a position, once a search deep enough to trust has found it. Reactive. */
  function trustedBestMove(positionFen: string): MoveRequest | null {
    const known = linesByFen.get(positionFen)
    return known && known.depth >= BEST_LINE_DEPTH ? (known.moves[0] ?? null) : null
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

  function searchAside(positionFen: string, minDepth: number): Promise<MoveRequest[] | null> {
    return new Promise((resolve) => {
      engine.evaluate({
        fen: positionFen,
        depth: minDepth,
        onUpdate: (update) => rememberLine(positionFen, update),
        onDone: () => {
          resolve(knownLine(positionFen))
          if (isThinking.value) startEvaluation(fen()) // The search this one interrupted.
        },
        onCancelled: () => resolve(knownLine(positionFen)),
      })
    })
  }

  return { evaluation, depth, isThinking, findBestLine, trustedBestMove }
}
