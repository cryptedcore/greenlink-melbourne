<script setup>
import { ref } from 'vue'

const fullName = ref('')
const email = ref('')
const selectedProject = ref('')
const participants = ref(1)

const errors = ref({})
const successMessage = ref('')

const validateForm = () => {
  errors.value = {}
  successMessage.value = ''

  // Validation 1: required field + minimum length
  if (fullName.value.trim() === '') {
    errors.value.fullName = 'Full name is required.'
  } else if (fullName.value.trim().length < 2) {
    errors.value.fullName = 'Full name must contain at least 2 characters.'
  }

  // Validation 2: email format
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  if (email.value.trim() === '') {
    errors.value.email = 'Email address is required.'
  } else if (!emailPattern.test(email.value)) {
    errors.value.email = 'Please enter a valid email address.'
  }

  // Validation 3: project selection
  if (selectedProject.value === '') {
    errors.value.project = 'Please select a project.'
  }

  // Validation 4: numeric range
  if (
    participants.value < 1 ||
    participants.value > 10 ||
    !Number.isInteger(Number(participants.value))
  ) {
    errors.value.participants =
      'Number of participants must be between 1 and 10.'
  }

  return Object.keys(errors.value).length === 0
}

const submitForm = () => {
  if (validateForm()) {
    successMessage.value =
      `Thank you, ${fullName.value}! Your volunteer registration has been submitted.`

    fullName.value = ''
    email.value = ''
    selectedProject.value = ''
    participants.value = 1
  }
}
</script>

<template>
  <main class="page">
    <h2>Volunteer With GreenLink</h2>

    <p>
      Register your interest in local environmental volunteering opportunities.
    </p>

    <section class="form-panel">
      <form
        class="volunteer-form"
        @submit.prevent="submitForm"
        novalidate
      >
        <div class="form-group">
          <label for="fullName">Full Name</label>

          <input
            id="fullName"
            v-model="fullName"
            type="text"
            placeholder="Enter your full name"
          />

          <p
            v-if="errors.fullName"
            class="error-message"
          >
            {{ errors.fullName }}
          </p>
        </div>

        <div class="form-group">
          <label for="email">Email Address</label>

          <input
            id="email"
            v-model="email"
            type="email"
            placeholder="Enter your email address"
          />

          <p
            v-if="errors.email"
            class="error-message"
          >
            {{ errors.email }}
          </p>
        </div>

        <div class="form-group">
          <label for="project">Preferred Project</label>

          <select
            id="project"
            v-model="selectedProject"
          >
            <option value="">Select a project</option>
            <option value="Community Tree Planting">
              Community Tree Planting
            </option>
            <option value="Native Habitat Restoration">
              Native Habitat Restoration
            </option>
            <option value="Community Garden Working Bee">
              Community Garden Working Bee
            </option>
          </select>

          <p
            v-if="errors.project"
            class="error-message"
          >
            {{ errors.project }}
          </p>
        </div>

        <div class="form-group">
          <label for="participants">
            Number of Participants
          </label>

          <input
            id="participants"
            v-model.number="participants"
            type="number"
            min="1"
            max="10"
          />

          <p
            v-if="errors.participants"
            class="error-message"
          >
            {{ errors.participants }}
          </p>
        </div>

        <button
          class="primary-button"
          type="submit"
        >
          Submit Registration
        </button>
      </form>

      <p
        v-if="successMessage"
        class="success-message"
      >
        {{ successMessage }}
      </p>
    </section>
  </main>
</template>