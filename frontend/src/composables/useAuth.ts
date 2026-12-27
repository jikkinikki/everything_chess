import { readonly, shallowRef } from 'vue'
import { ClientResponseError, type RecordModel } from 'pocketbase'
import { pb } from '@/lib/pocketbase'

export interface User {
  id: string
  email: string
  /** Empty if they did not give one. */
  name: string
}

export interface SignUpDetails {
  name: string
  email: string
  password: string
}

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
  return { id: record.id, email: record.email ?? '', name: record.name ?? '' }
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

async function logIn(email: string, password: string): Promise<void> {
  try {
    await users().authWithPassword(email, password)
  } catch (error) {
    throw new AuthError(messageFor(error, 'Wrong email or password.'))
  }
}

/** Creates the account, then signs in with it. */
async function signUp({ name, email, password }: SignUpDetails): Promise<void> {
  try {
    await users().create({ name, email, password, passwordConfirm: password })
  } catch (error) {
    throw new AuthError(messageFor(error, signUpProblem(error)))
  }
  await logIn(email, password)
}

function logOut(): void {
  pb.authStore.clear()
}

/** What to tell the user when a request fails; `invalidInput` is for a rejection of what they entered. */
function messageFor(error: unknown, invalidInput: string): string {
  if (!(error instanceof ClientResponseError)) return 'Something went wrong. Please try again.'
  if (error.status === 0 || error.status >= 500) return 'Could not reach the server. Please try again in a moment.'
  if (error.status === 429) return 'Too many attempts. Please wait a minute and try again.'
  return invalidInput
}

/** PocketBase reports what is wrong with each field it rejects. Only the first is shown. */
function signUpProblem(error: unknown): string {
  const fields: Record<string, { code?: string; message?: string }> =
    error instanceof ClientResponseError ? (error.response.data ?? {}) : {}

  const email = fields.email
  if (email?.code === 'validation_not_unique') return 'There is already an account with this email.'
  if (email) return 'Please enter a valid email address.'
  if (fields.password) return `Password: ${fields.password.message ?? 'not accepted.'}`
  if (fields.name) return `Name: ${fields.name.message ?? 'not accepted.'}`
  return 'Could not create the account.'
}

/** The signed-in user, and the ways to sign in and out. The same for every component that uses it. */
export function useAuth() {
  return { user: readonly(user), logIn, signUp, logOut }
}
