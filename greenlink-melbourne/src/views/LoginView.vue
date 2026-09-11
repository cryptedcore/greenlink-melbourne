<script setup>
import { ref } from 'vue'

const email = ref('')
const password = ref('')
const message = ref('')

const loginUser = () => {
  message.value = ''

  if (email.value.trim() === '') {
    message.value = 'Email address is required.'
    return
  }

  if (password.value === '') {
    message.value = 'Password is required.'
    return
  }

  const savedUsers = localStorage.getItem('greenlinkUsers')

  const users = savedUsers
    ? JSON.parse(savedUsers)
    : []

  const normalisedEmail = email.value.trim().toLowerCase()

  if (
  normalisedEmail === 'admin@greenlink.test' &&
  password.value === 'Admin123'
) {
  const adminUser = {
    fullName: 'GreenLink Admin',
    email: normalisedEmail,
    role: 'admin'
  }

  localStorage.setItem(
    'greenlinkCurrentUser',
    JSON.stringify(adminUser)
  )

  message.value = `Welcome, ${adminUser.fullName}!`

  email.value = ''
  password.value = ''

  return
}

  const matchedUser = users.find((user) => {
    return user.email === normalisedEmail && user.password === password.value
  })

  if (!matchedUser) {
    message.value = 'Incorrect email or password.'
    return
  }


  localStorage.setItem('greenlinkCurrentUser', JSON.stringify(matchedUser))

  message.value = `Welcome, ${matchedUser.fullName}!`

  email.value = ''
  password.value = ''
}
</script>

<template>
  <main class="page">
    <h2>Login</h2>
    <p>Login to your GreenLink Melbourne account.</p>

    <section class="form-panel">
      <form class="volunteer-form" @submit.prevent="loginUser" novalidate>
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

        <button class="primary-button" type="submit">
          Login
        </button>
      </form>

      <p v-if="message">
        {{ message }}
      </p>
    </section>
  </main>
</template>