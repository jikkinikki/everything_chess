<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { ClientResponseError } from 'pocketbase'
import PopupWindow from '@/components/PopupWindow.vue'
import { FriendsError, useFriends, type FriendStatus, type Friendship, type Player } from '@/composables/useFriends'

/** Wait this long after the last key before searching, so typing a name is one search, not one per letter. */
const SEARCH_DELAY_MS = 250
const MIN_SEARCH_LENGTH = 2

const open = defineModel<boolean>({ required: true })

const { friends, requestsReceived, requestsSent, loadError, friendshipWith, reload, searchPlayers, sendRequest, accept, remove } =
  useFriends()

const query = ref('')
const results = ref<Player[]>([])
const searchMessage = ref<string | null>(null)
const actionError = ref<string | null>(null)
/** The player whose button was pressed, until the server has answered. */
const playerBeingUpdated = ref<string | null>(null)

watch(open, (isOpen) => {
  if (isOpen) return void reload()
  query.value = ''
  actionError.value = null
})

let searchTimer: ReturnType<typeof setTimeout> | undefined
onUnmounted(() => clearTimeout(searchTimer))

watch(query, (text) => {
  clearTimeout(searchTimer)
  const trimmed = text.trim().toLowerCase()
  results.value = []
  searchMessage.value = null
  if (trimmed.length < MIN_SEARCH_LENGTH) return
  searchTimer = setTimeout(() => void search(trimmed), SEARCH_DELAY_MS)
})

async function search(text: string): Promise<void> {
  try {
    results.value = await searchPlayers(text)
    searchMessage.value = results.value.length ? null : 'No players with that username.'
  } catch (error) {
    if (error instanceof ClientResponseError && error.isAbort) return // A newer search replaced it.
    searchMessage.value = error instanceof FriendsError ? error.message : 'Could not search for players.'
  }
}

/** Runs one of the actions on a player, showing what went wrong if it fails. */
async function doAction(player: Player, action: () => Promise<void>): Promise<void> {
  if (playerBeingUpdated.value) return
  playerBeingUpdated.value = player.id
  actionError.value = null
  try {
    await action()
  } catch (error) {
    actionError.value = error instanceof FriendsError ? error.message : 'Something went wrong. Please try again.'
  } finally {
    playerBeingUpdated.value = null
  }
}

function statusWith(player: Player): FriendStatus | undefined {
  return friendshipWith(player)?.status
}

async function acceptFrom(player: Player): Promise<void> {
  const friendship = friendshipWith(player)
  if (friendship) await accept(friendship)
}

function unfriend(friendship: Friendship): void {
  if (!confirm(`Remove ${friendship.otherPlayer.username} from your friends?`)) return
  void doAction(friendship.otherPlayer, () => remove(friendship))
}
</script>

<template>
  <PopupWindow v-model="open" title="Friends" width="420px">
    <div class="friends">
      <label class="search">
        Find players by username
        <input
          v-model="query"
          type="search"
          placeholder="username"
          autocomplete="off"
          autocapitalize="none"
          spellcheck="false"
          autofocus
        />
      </label>

      <ul v-if="results.length" class="people">
        <li v-for="player in results" :key="player.id">
          <span class="username">{{ player.username }}</span>
          <span v-if="statusWith(player) === 'friends'" class="note">Friends</span>
          <span v-else-if="statusWith(player) === 'sent'" class="note">Request sent</span>
          <button
            v-else-if="statusWith(player) === 'received'"
            :disabled="playerBeingUpdated === player.id"
            @click="doAction(player, () => acceptFrom(player))"
          >
            Accept
          </button>
          <button v-else :disabled="playerBeingUpdated === player.id" @click="doAction(player, () => sendRequest(player))">
            Add friend
          </button>
        </li>
      </ul>
      <p v-if="searchMessage" class="note">{{ searchMessage }}</p>

      <p v-if="actionError || loadError" class="error" role="alert">{{ actionError ?? loadError }}</p>

      <section v-if="requestsReceived.length">
        <h3>Friend requests</h3>
        <ul class="people">
          <li v-for="friendship in requestsReceived" :key="friendship.id">
            <span class="username">{{ friendship.otherPlayer.username }}</span>
            <button :disabled="playerBeingUpdated === friendship.otherPlayer.id" @click="doAction(friendship.otherPlayer, () => accept(friendship))">
              Accept
            </button>
            <button :disabled="playerBeingUpdated === friendship.otherPlayer.id" @click="doAction(friendship.otherPlayer, () => remove(friendship))">
              Decline
            </button>
          </li>
        </ul>
      </section>

      <section>
        <h3>Your friends</h3>
        <ul v-if="friends.length" class="people">
          <li v-for="friendship in friends" :key="friendship.id">
            <span class="username">{{ friendship.otherPlayer.username }}</span>
            <button :disabled="playerBeingUpdated === friendship.otherPlayer.id" @click="unfriend(friendship)">Remove</button>
          </li>
        </ul>
        <p v-else class="note">No friends yet. Find someone above by their username.</p>
      </section>

      <section v-if="requestsSent.length">
        <h3>Sent requests</h3>
        <ul class="people">
          <li v-for="friendship in requestsSent" :key="friendship.id">
            <span class="username">{{ friendship.otherPlayer.username }}</span>
            <button :disabled="playerBeingUpdated === friendship.otherPlayer.id" @click="doAction(friendship.otherPlayer, () => remove(friendship))">
              Cancel
            </button>
          </li>
        </ul>
      </section>
    </div>
  </PopupWindow>
</template>

<style scoped>
.friends {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.search {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  font-size: 0.85rem;
}

.search input {
  padding: 0.45rem 0.6rem;
  font-size: 0.95rem;
}

h3 {
  margin: 0.5rem 0 0.25rem;
  font-size: 0.9rem;
}

.people {
  max-height: 40vh;
  overflow-y: auto;
  margin: 0;
  padding: 0;
  list-style: none;
}

.people li {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.35rem 0;
  border-bottom: 1px solid #eee;
}

.username {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.note {
  margin: 0;
  font-size: 0.85rem;
  color: #777;
}

.error {
  margin: 0;
  font-size: 0.85rem;
  color: #c9483a;
}
</style>
