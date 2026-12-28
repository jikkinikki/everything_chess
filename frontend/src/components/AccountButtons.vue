<script setup lang="ts">
import { ref } from 'vue'
import LoginSignupPopup, { type AccountForm } from '@/components/LoginSignupPopup.vue'
import FriendsPopup from '@/components/FriendsPopup.vue'
import { useAuth } from '@/composables/useAuth'
import { useFriends } from '@/composables/useFriends'

const { user, logOut } = useAuth()
const { requestsReceived } = useFriends()

const openAccountForm = ref<AccountForm | null>(null)
const isFriendsPopupOpen = ref(false)

function handleLogOut(): void {
  isFriendsPopupOpen.value = false
  logOut()
}
</script>

<template>
  <div class="account-buttons">
    <template v-if="user">
      <button
        class="friends-button"
        :title="requestsReceived.length ? `${requestsReceived.length} friend request(s) waiting` : 'Friends'"
        @click="isFriendsPopupOpen = true"
      >
        Friends
        <span v-if="requestsReceived.length" class="badge">{{ requestsReceived.length }}</span>
      </button>
      <span class="signed-in-as" :title="user.email">{{ user.username || user.email }}</span>
      <button @click="handleLogOut">Log out</button>
      <FriendsPopup v-model="isFriendsPopupOpen" />
    </template>
    <template v-else>
      <button @click="openAccountForm = 'login'">Log in</button>
      <button @click="openAccountForm = 'signup'">Sign up</button>
    </template>

    <LoginSignupPopup v-model="openAccountForm" />
  </div>
</template>

<style scoped>
.account-buttons {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}

.friends-button {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.badge {
  min-width: 1.2em;
  padding: 0 0.3em;
  border-radius: 0.6em;
  background: #ca3431;
  color: #fff;
  font-size: 0.75rem;
  font-weight: bold;
  line-height: 1.2em;
  text-align: center;
}

.signed-in-as {
  overflow: hidden;
  font-size: 0.9rem;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
