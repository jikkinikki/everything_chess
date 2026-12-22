import { onScopeDispose, ref, watch } from 'vue'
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

  const engine = new StockfishEngine(connectToStockfishWorker())

  watch(fen, startEvaluation, { immediate: true })
  onScopeDispose(() => engine.close())

  function startEvaluation(currentFen: string): void {
    depth.value = 0
    isThinking.value = true
    engine.evaluate({ fen: currentFen, depth: maxDepth, onUpdate: showUpdate, onDone: finishEvaluation })
  }

  /** The previous evaluation stays on screen until the new search reports, so the bar does not jump. */
  function showUpdate(update: EngineUpdate): void {
    evaluation.value = update.evaluation
    depth.value = update.depth
  }

  function finishEvaluation(): void {
    isThinking.value = false
  }

  return { evaluation, depth, isThinking }
}
