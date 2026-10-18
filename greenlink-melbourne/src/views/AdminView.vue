<script setup>
import { onUnmounted, ref } from 'vue'
import { onAuthStateChanged } from 'firebase/auth'
import { collection, getDocsFromServer } from 'firebase/firestore'
import { auth, db } from '../firebase.js'
import InteractiveTable from '../components/InteractiveTable.vue'
import AdminEmailForm from '../components/AdminEmailForm.vue'

const activeUserId = ref(auth.currentUser?.uid || '')
const registrations = ref([])
const isLoading = ref(true)
const loadError = ref('')
let requestVersion = 0

const columns = [
  { key: 'fullName', label: 'Name' },
  { key: 'email', label: 'Email' },
  { key: 'project', label: 'Project' },
  { key: 'participants', label: 'Participants', type: 'number' },
  { key: 'createdAt', label: 'Submitted', type: 'date' }
]

const loadRegistrations = async () => {
  const version = ++requestVersion
  const user = auth.currentUser
  registrations.value = []
  loadError.value = ''

  if (!user) {
    isLoading.value = false
    loadError.value = 'Please sign in with your administrator account.'
    return
  }

  isLoading.value = true

  try {
    const snapshot = await getDocsFromServer(
      collection(db, 'volunteerRegistrations')
    )

    // Discard a response if the account changed while it was loading.
    if (version !== requestVersion || auth.currentUser?.uid !== user.uid) return

    registrations.value = snapshot.docs.map((document) => {
      const data = document.data()
      return {
        id: document.id,
        fullName: data.fullName ?? '',
        email: data.email ?? '',
        project: data.project ?? '',
        participants: data.participants ?? null,
        createdAt: data.createdAt?.toMillis?.() ?? null
      }
    })
  } catch (error) {
    if (version !== requestVersion || auth.currentUser?.uid !== user.uid) return
    loadError.value = error.code === 'permission-denied'
      ? 'Your account does not have permission to view volunteer registrations.'
      : 'Unable to load registrations. Check your connection and try Refresh.'
    console.error('Loading volunteer registrations failed:', error.code)
  } finally {
    if (version === requestVersion) isLoading.value = false
  }
}

// Clear private records when the account signs out or changes in another tab.
const unsubscribe = onAuthStateChanged(auth, (user) => {
  activeUserId.value = user?.uid || ''
  void loadRegistrations()
})

onUnmounted(() => {
  requestVersion += 1
  unsubscribe()
})
</script>

<template>
  <main class="page">
    <h2>Admin Dashboard</h2>
    <p>Review volunteer registrations and send project information.</p>

    <section class="form-panel registrations-panel">
      <button
        class="primary-button"
        type="button"
        :disabled="isLoading"
        @click="loadRegistrations"
      >
        {{ isLoading ? 'Loading…' : 'Refresh registrations' }}
      </button>

      <p v-if="isLoading" role="status">Loading volunteer registrations…</p>
      <p v-else-if="loadError" class="error-message" role="alert">{{ loadError }}</p>
      <InteractiveTable
        v-else
        table-id="volunteer-registrations"
        caption="Volunteer registrations"
        :rows="registrations"
        :columns="columns"
      />
    </section>

    <AdminEmailForm v-if="activeUserId" :key="activeUserId" />
  </main>
</template>

<style scoped>
.registrations-panel { max-width: none; }
.registrations-panel > button { margin-bottom: 1rem; }
</style>
