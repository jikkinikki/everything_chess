<script setup lang="ts">
import { ref } from 'vue'
import AuthDialog, { type AuthMode } from '@/components/AuthDialog.vue'
import { useAuth } from '@/composables/useAuth'

const { user, logOut } = useAuth()

const dialogMode = ref<AuthMode | null>(null)
</script>

<template>
  <div class="account-menu">
    <template v-if="user">
      <span class="signed-in-as" :title="user.email">{{ user.name || user.email }}</span>
      <button @click="logOut">Log out</button>
    </template>
    <template v-else>
      <button @click="dialogMode = 'login'">Log in</button>
      <button @click="dialogMode = 'signup'">Sign up</button>
    </template>

    <AuthDialog v-model="dialogMode" />
  </div>
</template>

<style scoped>
.account-menu {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}

.signed-in-as {
  overflow: hidden;
  font-size: 0.9rem;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
