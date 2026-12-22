import engineScriptUrl from 'stockfish/bin/stockfish-19-lite-single.js?url'
import engineWasmUrl from 'stockfish/bin/stockfish-19-lite-single.wasm?url'
import type { EngineConnection } from './types'

/**
 * Starts the lite single-threaded Stockfish build in a Web Worker, so searching never blocks the page.
 * The engine reads where its .wasm file is from the part of the worker URL after the #.
 */
export function connectToStockfishWorker(): EngineConnection {
  const worker = new Worker(`${engineScriptUrl}#${encodeURIComponent(engineWasmUrl)}`)

  return {
    send: (command) => worker.postMessage(command),
    onLine: (listener) =>
      worker.addEventListener('message', (event: MessageEvent<unknown>) => {
        if (typeof event.data === 'string') listener(event.data)
      }),
    close: () => worker.terminate(),
  }
}
