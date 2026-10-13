<script setup>
import { ref } from 'vue'

const fullName = ref('')
const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const message = ref('')

const registerUser = () => {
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

  const savedUsers = localStorage.getItem('greenlinkUsers')

  const users = savedUsers
    ? JSON.parse(savedUsers)
    : []

  const normalisedEmail = email.value.trim().toLowerCase()

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

if (!emailPattern.test(normalisedEmail)) {
  message.value = 'Please enter a valid email address.'
  return
}

  const existingUser = users.find((user) => {
  return user.email === normalisedEmail
})

if (existingUser) {
  message.value = 'An account with this email already exists.'
  return
}

const newUser = {
  fullName: fullName.value.trim(),
  email: normalisedEmail,
  password: password.value,
  role: 'user'
}

users.push(newUser)



localStorage.setItem('greenlinkUsers', JSON.stringify(users))

  message.value = 'Account created successfully.'

  fullName.value = ''
  email.value = ''
  password.value = ''
  confirmPassword.value = ''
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

        <button class="primary-button" type="submit">
          Create Account
        </button>
      </form>

      <p v-if="message">
        {{ message }}
      </p>
    </section>
  </main>
</template>