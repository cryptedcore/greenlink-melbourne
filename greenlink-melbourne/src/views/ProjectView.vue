<script setup>
import { ref } from 'vue'

const projects = ref([
  {
    id: 1,
    title: 'Community Tree Planting',
    place: 'Carlton',
    category: 'Tree Planting',
    date: '29 August 2026',
    ratings: [],
    selectedRating: 0
  },
  {
    id: 2,
    title: 'Native Habitat Restoration',
    place: 'Yarra Bend',
    category: 'Biodiversity',
    date: '5 September 2026',
    ratings: [],
    selectedRating: 0
  },
  {
    id: 3,
    title: 'Community Garden Working Bee',
    place: 'Richmond',
    category: 'Community Gardening',
    date: '12 September 2026',
    ratings: [],
    selectedRating: 0
  }
])

const averageRating = (project) => {
  if (project.ratings.length === 0) {
    return '0.0'
  }

  const sum = project.ratings.reduce(
    (acc, rating) => acc + rating,
    0
  )

  const average = sum / project.ratings.length

  return average.toFixed(1)
}

const submitRating = (project) => {
  if (
    project.selectedRating < 1 ||
    project.selectedRating > 5
  ) {
    return
  }

  project.ratings.push(project.selectedRating)

  project.selectedRating = 0
}
</script>

<template>
  <main class="page">
    <h2>Urban Greening Projects</h2>

    <p>{{ projects.length }} projects available</p>

    <div class="project-grid">
      <article
        v-for="project in projects"
        :key="project.id"
        class="project-card"
      >
        <h3>{{ project.title }}</h3>

        <span class="category">
          {{ project.category }}
        </span>

        <p>
          <strong>Location:</strong>
          {{ project.place }}
        </p>

        <p>
          <strong>Date:</strong>
          {{ project.date }}
        </p>

        <div class="rating-section">
          <p>
            <strong>Rate this project:</strong>
          </p>

          <select v-model.number="project.selectedRating">
            <option :value="0">Select rating</option>
            <option :value="1">1 ★</option>
            <option :value="2">2 ★★</option>
            <option :value="3">3 ★★★</option>
            <option :value="4">4 ★★★★</option>
            <option :value="5">5 ★★★★★</option>
          </select>

          <button
            class="primary-button"
            type="button"
            @click="submitRating(project)"
          >
            Submit Rating
          </button>

          <p>
            <strong>Average Rating:</strong>
            {{ averageRating(project) }} / 5
          </p>

          <p>
            {{ project.ratings.length }} ratings
          </p>
        </div>
      </article>
    </div>
  </main>
</template>