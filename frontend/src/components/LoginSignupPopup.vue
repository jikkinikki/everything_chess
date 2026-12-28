<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { AuthError, useAuth } from '@/composables/useAuth'

export type AuthMode = 'login' | 'signup'

/** PocketBase's own minimum. Checked here too, so the user hears about it before sending. */
const MIN_PASSWORD_LENGTH = 8

/** Which form is open, or null while the dialog is closed. The dialog sets it to null when it closes. */
const mode = defineModel<AuthMode | null>({ required: true })

const { logIn, signUp } = useAuth()

const dialog = useTemplateRef('dialog')

const name = ref('')
const email = ref('')
const password = ref('')
const passwordAgain = ref('')
const errorMessage = ref<string | null>(null)
const isSending = ref(false)

const isSignUp = computed(() => mode.value === 'signup')

watch(mode, async (newMode, oldMode) => {
  errorMessage.value = null
  if (!newMode) return dialog.value?.close()
  if (!oldMode) {
    // Opened fresh: nothing from last time is left in the form. Switching forms keeps what was typed.
    name.value = email.value = password.value = passwordAgain.value = ''
    dialog.value?.showModal()
  }
  await nextTick()
  dialog.value?.querySelector('input')?.focus()
})

async function submit(): Promise<void> {
  if (isSending.value) return
  if (isSignUp.value && password.value !== passwordAgain.value) {
    errorMessage.value = 'The passwords do not match.'
    return
  }

  isSending.value = true
  errorMessage.value = null
  try {
    if (isSignUp.value) await signUp({ name: name.value.trim(), email: email.value.trim(), password: password.value })
    else await logIn(email.value.trim(), password.value)
    mode.value = null
  } catch (error) {
    errorMessage.value = error instanceof AuthError ? error.message : 'Something went wrong. Please try again.'
  } finally {
    isSending.value = false
  }
}

// A click on the dimmed page around the dialog lands on the dialog element itself. It closes the dialog
// only if it also started there, so selecting text in a field and letting go outside does not.
let pressedOnBackdrop = false

function rememberPress(event: MouseEvent): void {
  pressedOnBackdrop = event.target === dialog.value
}

function closeOnBackdrop(event: MouseEvent): void {
  if (pressedOnBackdrop && event.target === dialog.value) mode.value = null
}
</script>

<template>
  <!-- Escape closes a modal dialog by itself; @close lets the model know. -->
  <dialog
    ref="dialog"
    class="auth-dialog"
    @close="mode = null"
    @mousedown="rememberPress"
    @click="closeOnBackdrop"
  >
    <form v-if="mode" class="auth-form" @submit.prevent="submit">
      <header class="form-header">
        <h2>{{ isSignUp ? 'Create an account' : 'Log in' }}</h2>
        <button type="button" class="close" aria-label="Close" @click="mode = null">✕</button>
      </header>

      <label v-if="isSignUp">
        Name <span class="optional">(optional)</span>
        <input v-model="name" type="text" autocomplete="nickname" maxlength="100" />
      </label>
      <label>
        Email
        <input v-model="email" type="email" autocomplete="email" required />
      </label>
      <label>
        Password
        <input
          v-model="password"
          type="password"
          :autocomplete="isSignUp ? 'new-password' : 'current-password'"
          :minlength="isSignUp ? MIN_PASSWORD_LENGTH : undefined"
          required
        />
      </label>
      <label v-if="isSignUp">
        Repeat password
        <input v-model="passwordAgain" type="password" autocomplete="new-password" required />
      </label>

      <p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>

      <button type="submit" class="submit" :disabled="isSending">
        {{ isSending ? 'Please wait…' : isSignUp ? 'Sign up' : 'Log in' }}
      </button>

      <p class="switch">
        <template v-if="isSignUp">
          Already have an account? <button type="button" @click="mode = 'login'">Log in</button>
        </template>
        <template v-else>
          No account yet? <button type="button" @click="mode = 'signup'">Sign up</button>
        </template>
      </p>
    </form>
  </dialog>
</template>

<style scoped>
.auth-dialog {
  width: min(360px, calc(100vw - 2rem));
  padding: 0;
  border: none;
  border-radius: 8px;
  box-shadow: 0 8px 32px rgb(0 0 0 / 0.3);
}

.auth-dialog::backdrop {
  background: rgb(0 0 0 / 0.4);
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1.25rem 1.5rem 1.5rem;
}

.form-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.form-header h2 {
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

label {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  font-size: 0.85rem;
}

.optional {
  color: #999;
}

input {
  padding: 0.45rem 0.6rem;
  font-size: 0.95rem;
}

.error {
  margin: 0;
  font-size: 0.85rem;
  color: #c9483a;
}

.submit {
  padding: 0.5rem;
  font-size: 0.95rem;
}

.switch {
  margin: 0;
  font-size: 0.85rem;
  text-align: center;
  color: #777;
}

.switch button {
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  color: #3a6fb0;
  text-decoration: underline;
  cursor: pointer;
}
</style>
