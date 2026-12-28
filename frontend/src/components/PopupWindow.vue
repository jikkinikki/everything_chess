<script setup lang="ts">
import { useTemplateRef, watch } from 'vue'

withDefaults(
  defineProps<{
    title: string
    width?: string
  }>(),
  { width: '360px' },
)

/** Whether the popup is open. The popup sets it to false when the user closes it. */
const open = defineModel<boolean>({ required: true })

/** The browser's own <dialog> element, which does the dimming, Escape key and focus handling. */
const dialogElement = useTemplateRef('dialogElement')

// After rendering, so the content is there to take focus when the popup opens.
watch(
  open,
  (isOpen) => {
    if (isOpen && !dialogElement.value?.open) dialogElement.value?.showModal()
    else if (!isOpen) dialogElement.value?.close()
  },
  { flush: 'post' },
)

// A click on the dimmed page around the popup lands on the <dialog> element itself. It closes the popup
// only if it also started there, so selecting text in a field and letting go outside does not.
let pressedOnBackdrop = false

function rememberPress(event: MouseEvent): void {
  pressedOnBackdrop = event.target === dialogElement.value
}

function closeOnBackdrop(event: MouseEvent): void {
  if (pressedOnBackdrop && event.target === dialogElement.value) open.value = false
}
</script>

<template>
  <!-- Escape closes an open popup by itself; @close lets the model know. -->
  <dialog
    ref="dialogElement"
    class="popup"
    :style="{ width: `min(${width}, calc(100vw - 2rem))` }"
    @close="open = false"
    @mousedown="rememberPress"
    @click="closeOnBackdrop"
  >
    <div v-if="open" class="content">
      <header class="popup-header">
        <h2>{{ title }}</h2>
        <button type="button" class="close" aria-label="Close" @click="open = false">✕</button>
      </header>
      <slot />
    </div>
  </dialog>
</template>

<style scoped>
.popup {
  padding: 0;
  border: none;
  border-radius: 8px;
  box-shadow: 0 8px 32px rgb(0 0 0 / 0.3);
}

.popup::backdrop {
  background: rgb(0 0 0 / 0.4);
}

.content {
  padding: 1.25rem 1.5rem 1.5rem;
}

.popup-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.75rem;
}

.popup-header h2 {
  margin: 0;
  font-size: 1.2rem;
}

.close {
  border: none;
  background: none;
  font-size: 1rem;
  color: #777;
  cursor: pointer;
}
</style>
