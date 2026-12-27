/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** PocketBase's address, if it is not on the page's own origin. */
  readonly VITE_POCKETBASE_URL?: string
}
