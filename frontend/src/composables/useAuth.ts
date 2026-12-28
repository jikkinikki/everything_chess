import { readonly, shallowRef } from 'vue'
import { ClientResponseError, type RecordModel } from 'pocketbase'
import { errorMessageFor, pb } from '@/lib/pocketbase'

export interface User {
  id: string
  email: string
  /** Unique, and what others find them by. */
  username: string
}

export interface SignUpDetails {
  username: string
  email: string
  password: string
}

/** What PocketBase accepts as a username. Usernames are lowercase, so they never differ only by case. */
export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/
export const USERNAME_RULES = '3 to 20 characters: lowercase letters, digits and _'

/** Thrown by logIn and signUp, with a message that can be shown to the user as it is. */
export class AuthError extends Error {}

const users = () => pb.collection('users')

// One signed-in user for the whole app, kept in step with the PocketBase client, which remembers it
// across reloads and clears it when its token runs out.
const user = shallowRef<User | null>(currentUser())
pb.authStore.onChange(() => (user.value = currentUser()))

function currentUser(): User | null {
  const record = pb.authStore.isValid ? pb.authStore.record : null
  return record ? toUser(record) : null
}

function toUser(record: RecordModel): User {
  return { id: record.id, email: record.email ?? '', username: record.username ?? '' }
}

/**
 * A remembered user may have been deleted, or their password changed, since they last came. Checking
 * once when the page loads also renews their token, so someone who comes back often stays signed in.
 */
async function checkRememberedUser(): Promise<void> {
  if (!pb.authStore.isValid) return
  try {
    await users().authRefresh()
  } catch (error) {
    // Being offline, or the server being down, is no reason to sign them out.
    if (error instanceof ClientResponseError && [401, 403, 404].includes(error.status)) pb.authStore.clear()
  }
}

void checkRememberedUser()

/** Either their email or their username will do as `identity`. */
async function logIn(identity: string, password: string): Promise<void> {
  try {
    await users().authWithPassword(identity, password)
  } catch (error) {
    throw new AuthError(errorMessageFor(error, 'Wrong email, username or password.'))
  }
}

/** Creates the account, then signs in with it. */
async function signUp({ username, email, password }: SignUpDetails): Promise<void> {
  try {
    await users().create({ username, email, password, passwordConfirm: password })
  } catch (error) {
    throw new AuthError(errorMessageFor(error, signUpErrorMessage(error)))
  }
  await logIn(email, password)
}

function logOut(): void {
  pb.authStore.clear()
}

/** PocketBase reports what is wrong with each field it rejects. Only the first is shown. */
function signUpErrorMessage(error: unknown): string {
  const fields: Record<string, { code?: string; message?: string }> =
    error instanceof ClientResponseError ? (error.response.data ?? {}) : {}

  const { username, email, password } = fields
  if (username?.code === 'validation_not_unique') return 'This username is taken.'
  if (username) return `Usernames are ${USERNAME_RULES}.`
  if (email?.code === 'validation_not_unique') return 'There is already an account with this email.'
  if (email) return 'Please enter a valid email address.'
  if (password) return `Password: ${password.message ?? 'not accepted.'}`
  return 'Could not create the account.'
}

/** The signed-in user, and the ways to sign in and out. The same for every component that uses it. */
export function useAuth() {
  return { user: readonly(user), logIn, signUp, logOut }
}
