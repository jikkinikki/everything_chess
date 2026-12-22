import { computed, onScopeDispose, ref, watch } from 'vue'
import type { MoveRequest } from '@/lib/chess/types'
import { StockfishEngine } from '@/lib/engine/StockfishEngine'
import { connectToStockfishWorker } from '@/lib/engine/stockfishWorker'
import type { EngineUpdate, Evaluation } from '@/lib/engine/types'

/**
 * Evaluates whatever position `fen` returns, re-evaluating each time it changes.
 * The engine runs in a Web Worker and is shut down when the component using this is unmounted.
 */
export function useEngineEvaluation(fen: () => string, maxDepth: number) {
  const evaluation = ref<Evaluation | null>(null)
  const depth = ref(0)
  const isThinking = ref(false)
  const latestLine = ref<{ fen: string; moves: MoveRequest[] } | null>(null)

  /** The engine's best line for the position `fen` returns now, or null until its search reports one. */
  const bestLine = computed(() => {
    const line = latestLine.value
    return line && line.fen === fen() && line.moves.length > 0 ? line.moves : null
  })

  const engine = new StockfishEngine(connectToStockfishWorker())

  watch(fen, startEvaluation, { immediate: true })
  onScopeDispose(() => engine.close())

  function startEvaluation(currentFen: string): void {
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
    latestLine.value = { fen: searchedFen, moves: update.bestLine }
  }

  function finishEvaluation(): void {
    isThinking.value = false
  }

  return { evaluation, depth, isThinking, bestLine }
}
