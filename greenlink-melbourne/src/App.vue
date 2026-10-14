<script setup>
import { ref, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { auth } from './firebase.js'

const router = useRouter()
const currentUser = ref(null)
const authReady = ref(false)
const logoutError = ref('')

const unsubscribe = onAuthStateChanged(auth, (user) => {
  currentUser.value = user
  authReady.value = true
})

onUnmounted(unsubscribe)

const logoutUser = () => {
  logoutError.value = ''

  signOut(auth)
    .then(() => {
      router.push('/')
    })
    .catch((error) => {
      logoutError.value = 'Unable to log out. Please try again.'
      console.error('Firebase sign-out error:', error.code)
    })
}
</script>
<template>
  <div class="app-shell">
    <header class="site-header">
      <div class="header-inner">
        <RouterLink class="brand" to="/">
          GreenLink Melbourne
        </RouterLink>

        <nav class="main-nav">
         <RouterLink to="/">Home</RouterLink>
         <RouterLink to="/projects">Projects</RouterLink>
         <RouterLink to="/volunteer">Volunteer</RouterLink>
         <template v-if="authReady">
  <template v-if="currentUser">
    <span>Signed in: {{ currentUser.email }}</span>

    <button
      type="button"
      class="primary-button"
      @click="logoutUser"
    >
      Logout
    </button>
  </template>

  <template v-else>
    <RouterLink to="/register">Register</RouterLink>
    <RouterLink to="/login">Login</RouterLink>
  </template>
</template>

<span v-if="logoutError" role="alert">
  {{ logoutError }}
</span>
         
        </nav>
      </div>
    </header>

    <RouterView />

    <footer class="site-footer">
      GreenLink Melbourne — Supporting greener communities.
    </footer>
  </div>
</template>
