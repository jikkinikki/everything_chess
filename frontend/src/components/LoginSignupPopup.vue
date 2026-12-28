<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import PopupWindow from '@/components/PopupWindow.vue'
import { AuthError, USERNAME_PATTERN, USERNAME_RULES, useAuth } from '@/composables/useAuth'

export type AccountForm = 'login' | 'signup'

/** PocketBase's own minimum. Checked here too, so the user hears about it before sending. */
const MIN_PASSWORD_LENGTH = 8

/** Which form is open, or null while the popup is closed. The popup sets it to null when it closes. */
const openForm = defineModel<AccountForm | null>({ required: true })

const { logIn, signUp } = useAuth()

const formElement = useTemplateRef('formElement')

const username = ref('')
/** On the login form, their email or username. */
const email = ref('')
const password = ref('')
const passwordAgain = ref('')
const errorMessage = ref<string | null>(null)
const isSending = ref(false)

const isSignUp = computed(() => openForm.value === 'signup')

const isOpen = computed({
  get: () => openForm.value !== null,
  set: (open) => {
    if (!open) openForm.value = null
  },
})

watch(
  openForm,
  (newForm, oldForm) => {
    errorMessage.value = null
    // Closing forgets what was typed. Switching between the forms keeps it.
    if (!newForm) username.value = email.value = password.value = passwordAgain.value = ''
    // On opening, `autofocus` puts the cursor in the first field; on switching, this does.
    if (newForm && oldForm) formElement.value?.querySelector('input')?.focus()
  },
  { flush: 'post' },
)

async function submit(): Promise<void> {
  if (isSending.value) return
  errorMessage.value = isSignUp.value ? findSignUpMistake() : null
  if (errorMessage.value) return

  isSending.value = true
  try {
    if (isSignUp.value) await signUp({ username: username.value, email: email.value.trim(), password: password.value })
    else await logIn(email.value.trim(), password.value)
    openForm.value = null
  } catch (error) {
    errorMessage.value = error instanceof AuthError ? error.message : 'Something went wrong. Please try again.'
  } finally {
    isSending.value = false
  }
}

function findSignUpMistake(): string | null {
  if (!USERNAME_PATTERN.test(username.value)) return `Usernames are ${USERNAME_RULES}.`
  if (password.value !== passwordAgain.value) return 'The passwords do not match.'
  return null
}

/** Usernames are lowercase, so whatever is typed becomes lowercase. */
function handleUsernameInput(event: Event): void {
  const input = event.target as HTMLInputElement
  username.value = input.value.toLowerCase().trim()
  input.value = username.value
}
</script>

<template>
  <PopupWindow v-model="isOpen" :title="isSignUp ? 'Create an account' : 'Log in'">
    <form ref="formElement" class="auth-form" @submit.prevent="submit">
      <label v-if="isSignUp">
        Username
        <input
          :value="username"
          type="text"
          autocomplete="username"
          autocapitalize="none"
          spellcheck="false"
          maxlength="20"
          :title="`Usernames are ${USERNAME_RULES}.`"
          required
          autofocus
          @input="handleUsernameInput"
        />
      </label>
      <label>
        {{ isSignUp ? 'Email' : 'Email or username' }}
        <input
          v-model="email"
          :type="isSignUp ? 'email' : 'text'"
          :autocomplete="isSignUp ? 'email' : 'username'"
          autocapitalize="none"
          spellcheck="false"
          required
          :autofocus="!isSignUp"
        />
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
          Already have an account? <button type="button" @click="openForm = 'login'">Log in</button>
        </template>
        <template v-else>
          No account yet? <button type="button" @click="openForm = 'signup'">Sign up</button>
        </template>
      </p>
    </form>
  </PopupWindow>
</template>

<style scoped>
.auth-form {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

label {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  font-size: 0.85rem;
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
