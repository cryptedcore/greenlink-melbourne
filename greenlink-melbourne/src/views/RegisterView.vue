]<script setup>
import { ref } from 'vue'

const fullName = ref('')
const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const message = ref('')

// Next step:
// write the registration logic here yourself with guidance.
// It will need to:
// 1. validate the four fields
// 2. check that passwords match
// 3. check whether the email already exists
// 4. save a new user
// 5. display a success/error message
</script>

<template>
  <main class="page">
    <h2>Create an Account</h2>
    <p>Register for a GreenLink Melbourne account.</p>

    <section class="form-panel">
      <form class="volunteer-form">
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