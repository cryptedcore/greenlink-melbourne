<script setup>
import { ref } from 'vue'

const email = ref('')
const password = ref('')
const message = ref('')

const loginUser = () => {
  message.value = ''

  // We will add the actual account check next.
}
</script>

<template>
  <main class="page">
    <h2>Login</h2>
    <p>Login to your GreenLink Melbourne account.</p>

    <section class="form-panel">
      <form
        class="volunteer-form"
        @submit.prevent="loginUser"
        novalidate
      >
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