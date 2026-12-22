<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useChessComGames } from '@/composables/useChessComGames'
import { outcomeFor, type GameSummary } from '@/lib/chesscom/gameSummary'
import { QUERY_KEYS, readUrlQuery, writeUrlQuery } from '@/lib/urlQuery'

defineProps<{
  /** Highlights the game that is currently open. */
  selectedGameId?: string | null
}>()

/** The component only reports which game was picked. Whoever uses it decides how to open it. */
const emit = defineEmits<{
  select: [game: GameSummary]
  /** The user searched for a player. Not sent for the search a link starts when the page loads. */
  search: [username: string]
}>()

const usernameInput = ref('')
const { games, searchedUsername, isLoading, errorMessage, hasOlderGames, search, loadOlderGames } =
  useChessComGames()

// The searched player is kept in the URL, so a reload or a shared link searches again.
onMounted(() => {
  const username = readUrlQuery(QUERY_KEYS.user)?.trim()
  if (!username) return
  usernameInput.value = username
  search(username)
})

function submitSearch(): void {
  const username = usernameInput.value.trim()
  if (!username) return
  writeUrlQuery({ [QUERY_KEYS.user]: username })
  search(username)
  emit('search', username)
}

function outcomeClass(game: GameSummary): string {
  return searchedUsername.value ? (outcomeFor(game, searchedUsername.value) ?? '') : ''
}

function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}
</script>

<template>
  <section class="game-search">
    <form class="search-form" @submit.prevent="submitSearch">
      <input v-model="usernameInput" type="text" placeholder="chess.com username" autocomplete="off" />
      <button type="submit" :disabled="isLoading || !usernameInput.trim()">Search</button>
    </form>

    <p v-if="errorMessage" class="message error">{{ errorMessage }}</p>

    <ul v-if="games.length" class="game-list">
      <li v-for="game in games" :key="game.id">
        <button
          class="game"
          :class="[outcomeClass(game), { selected: game.id === selectedGameId }]"
          @click="emit('select', game)"
        >
          <span class="players">
            {{ game.white.username }} ({{ game.white.rating }}) vs {{ game.black.username }} ({{ game.black.rating }})
          </span>
          <span class="details">{{ game.result }} · {{ game.timeClass }} · {{ formatDate(game.endedAt) }}</span>
        </button>
      </li>
    </ul>

    <p v-if="isLoading" class="message">Loading games…</p>
    <p v-else-if="searchedUsername && !errorMessage && !games.length" class="message">No games found.</p>

    <button v-if="hasOlderGames && !isLoading" class="load-older" @click="loadOlderGames">
      Load older games
    </button>
  </section>
</template>

<style scoped>
.game-search {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.search-form {
  display: flex;
  gap: 0.5rem;
}

.search-form input {
  flex: 1;
  min-width: 0;
  padding: 0.4rem 0.6rem;
}

.game-list {
  /* About as tall as the board beside it. */
  max-height: max(300px, calc(100vh - 14rem));
  overflow-y: auto;
  margin: 0;
  padding: 0;
  list-style: none;
}

.game {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  margin-bottom: 4px;
  padding: 0.4rem 0.6rem;
  border: 1px solid #ddd;
  border-left: 4px solid #ccc;
  background: #fff;
  text-align: left;
  cursor: pointer;
}

.game:hover {
  background: #f5f5f5;
}

.game.selected {
  background: #fff4cc;
}

.game.win {
  border-left-color: #5a9e3a;
}

.game.loss {
  border-left-color: #c9483a;
}

.game.draw {
  border-left-color: #999;
}

.players {
  font-size: 0.9rem;
}

.details {
  font-size: 0.75rem;
  color: #777;
}

.message {
  margin: 0;
  font-size: 0.85rem;
  color: #777;
}

.message.error {
  color: #c9483a;
}
</style>
