<script setup>
import { ref } from 'vue'
import { createUserWithEmailAndPassword } from 'firebase/auth'
import { doc, setDoc } from 'firebase/firestore'
import { auth, db } from '../firebase.js'

const fullName = ref('')
const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const message = ref('')
const isRegistering = ref(false)

const registerUser = () => {
  if (isRegistering.value) return
  message.value = ''

  if (fullName.value.trim() === '') {
    message.value = 'Full name is required.'
    return
  }

  if (email.value.trim() === '') {
    message.value = 'Email address is required.'
    return
  }

  if (password.value === '') {
    message.value = 'Password is required.'
    return
  }

  if (password.value.length < 6) {
    message.value = 'Password must contain at least 6 characters.'
    return
  }

  if (password.value !== confirmPassword.value) {
    message.value = 'Passwords do not match.'
    return
  }


  const normalisedEmail = email.value.trim().toLowerCase()

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

if (!emailPattern.test(normalisedEmail)) {
  message.value = 'Please enter a valid email address.'
  return
}

  const submittedName = fullName.value.trim()
isRegistering.value = true

return createUserWithEmailAndPassword(
  auth,
  normalisedEmail,
  password.value
)
  .then(async ({ user }) => {
    try {
      await setDoc(doc(db, 'users', user.uid), {
        fullName: submittedName,
        email: user.email,
        role: 'user'
      })
    } catch (error) {
      message.value =
        'Your account was created, but your profile could not be saved. Please contact the administrator before registering again.'
      console.error('Profile creation failed:', error.code)
      return
    }

    message.value = 'Account and profile created successfully.'

    fullName.value = ''
    email.value = ''
    password.value = ''
    confirmPassword.value = ''
  })
  .catch((error) => {
    message.value = error.code === 'auth/email-already-in-use'
      ? 'An account with this email already exists. Please log in.'
      : 'Unable to create your account. Please try again.'

    console.error('Registration failed:', error.code)
  })
    .finally(() => {
    isRegistering.value = false
  })
}
</script>

<template>
  <main class="page">
    <h2>Create an Account</h2>
    <p>Register for a GreenLink Melbourne account.</p>

    <section class="form-panel">
      <form class="volunteer-form" @submit.prevent="registerUser" novalidate>
        <div class="form-group">
          <label for="fullName">Full Name</label>

          <input
            id="fullName"
            v-model="fullName"
            type="text"
            placeholder="Enter your full name"
          />
        </div>

        <div class="form-group">
          <label for="email">Email Address</label>

          <input
            id="email"
            v-model="email"
            type="email"
            placeholder="Enter your email address"
          />
        </div>

        <div class="form-group">
          <label for="password">Password</label>

          <input
            id="password"
            v-model="password"
            type="password"
            placeholder="Enter your password"
          />
        </div>

        <div class="form-group">
          <label for="confirmPassword">Confirm Password</label>

          <input
            id="confirmPassword"
            v-model="confirmPassword"
            type="password"
            placeholder="Enter your password again"
          />
        </div>

        <button
  class="primary-button"
  type="submit"
  :disabled="isRegistering"
>
  {{ isRegistering ? 'Creating account…' : 'Create Account' }}
</button>
      </form>

      <p v-if="message">
        {{ message }}
      </p>
    </section>
  </main>
</template>