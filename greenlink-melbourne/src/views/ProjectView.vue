<script setup>
import { computed, ref, watch } from 'vue'
import InteractiveTable from '../components/InteractiveTable.vue'
import ProjectMap from '../components/ProjectMap.vue'

// Demonstration records: the first three reuse the original GreenLink projects.
// ISO date strings also sort in calendar order in the table.
const projects = ref([
  { id: 1, title: 'Community Tree Planting', place: 'Carlton',
    category: 'Tree Planting', date: '2026-11-07' },
  { id: 2, title: 'Native Habitat Restoration', place: 'Yarra Bend',
    category: 'Biodiversity', date: '2026-11-08' },
  { id: 3, title: 'Community Garden Working Bee', place: 'Richmond',
    category: 'Community Gardening', date: '2026-11-14' },
  { id: 4, title: 'Street Tree Care', place: 'Fitzroy',
    category: 'Tree Planting', date: '2026-11-15' },
  { id: 5, title: 'Pollinator Garden Planting', place: 'Brunswick',
    category: 'Biodiversity', date: '2026-11-21' },
  { id: 6, title: 'Coastal Habitat Care', place: 'St Kilda',
    category: 'Biodiversity', date: '2026-11-22' },
  { id: 7, title: 'Community Compost Workshop', place: 'Footscray',
    category: 'Community Gardening', date: '2026-11-28' },
  { id: 8, title: 'Waterfront Greening', place: 'Docklands',
    category: 'Tree Planting', date: '2026-11-29' },
  { id: 9, title: 'Neighbourhood Food Garden', place: 'Kensington',
    category: 'Community Gardening', date: '2026-12-05' },
  { id: 10, title: 'Native Seed Collection', place: 'Collingwood',
    category: 'Biodiversity', date: '2026-12-06' },
  { id: 11, title: 'Pocket Park Planting', place: 'North Melbourne',
    category: 'Tree Planting', date: '2026-12-12' },
  { id: 12, title: 'Community Herb Garden', place: 'Southbank',
    category: 'Community Gardening', date: '2026-12-13' }
].map((project) => ({
  ...project,
  ratings: [],
  selectedRating: 0
})))

const columns = [
  { key: 'title', label: 'Project' },
  { key: 'place', label: 'Location' },
  { key: 'category', label: 'Category' },
  { key: 'date', label: 'Date' },
  { key: 'average', label: 'Average / 5', type: 'number' },
  { key: 'ratingCount', label: 'Ratings', type: 'number' }
]

const averageRating = (project) => {
  if (project.ratings.length === 0) return '0.0'
  const sum = project.ratings.reduce((total, rating) => total + rating, 0)
  return (sum / project.ratings.length).toFixed(1)
}

// Both the table and the rating panel use the same project data.
const projectRows = computed(() => projects.value.map((project) => ({
  id: project.id,
  title: project.title,
  place: project.place,
  category: project.category,
  date: project.date,
  average: Number(averageRating(project)),
  ratingCount: project.ratings.length
})))

const selectedProjectId = ref(1)
const selectedProject = computed(() =>
  projects.value.find((project) => project.id === selectedProjectId.value)
)
const ratingMessage = ref('')

watch(selectedProjectId, () => {
  ratingMessage.value = ''
})

const submitRating = (project) => {
  if (!project) return
  const rating = Number(project.selectedRating)
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return

  project.ratings.push(rating)
  project.selectedRating = 0
  ratingMessage.value = 'Your rating for ' + project.title + ' has been added.'
}
</script>

<template>
  <main class="page">
    <h2>Urban Greening Projects</h2>
    <p>{{ projects.length }} demonstration projects</p>
    <p>Demonstration listings: the activities and dates below are examples.</p>

    <section class="form-panel projects-panel">
      <InteractiveTable
        table-id="projects"
        caption="Environmental projects"
        :rows="projectRows"
        :columns="columns"
      />
    </section>

    <ProjectMap :projects="projects" />

    <section class="form-panel rating-panel" aria-labelledby="project-rating-heading">
      <h3 id="project-rating-heading">Rate a project</h3>
      <div class="rating-controls">
        <label for="rating-project">Choose a project</label>
        <select id="rating-project" v-model.number="selectedProjectId">
          <option v-for="project in projects" :key="project.id" :value="project.id">
            {{ project.title }}
          </option>
        </select>

        <template v-if="selectedProject">
          <p class="rating-summary">
            <strong>{{ selectedProject.title }}</strong><br />
            {{ selectedProject.place }} · {{ selectedProject.date }}<br />
            Average: {{ averageRating(selectedProject) }} / 5
            ({{ selectedProject.ratings.length }} ratings)
          </p>

          <label for="project-rating">Your rating</label>
          <select id="project-rating" v-model.number="selectedProject.selectedRating">
            <option :value="0">Select rating</option>
            <option :value="1">1 star</option>
            <option :value="2">2 stars</option>
            <option :value="3">3 stars</option>
            <option :value="4">4 stars</option>
            <option :value="5">5 stars</option>
          </select>

          <button
            class="primary-button"
            type="button"
            :disabled="selectedProject.selectedRating === 0"
            @click="submitRating(selectedProject)"
          >Submit Rating</button>
        </template>
      </div>
      <p v-if="ratingMessage" class="success-message" role="status">{{ ratingMessage }}</p>
      <p>Ratings are kept for the current page session.</p>
    </section>
  </main>
</template>

<style scoped>
.projects-panel { max-width: none; margin-top: 1.5rem; }
.rating-panel { margin-top: 2rem; }
.rating-controls { display: grid; gap: 0.75rem; }
.rating-controls label { font-weight: 700; }
.rating-controls select { min-height: 44px; }
.rating-summary { line-height: 1.6; }
.rating-controls button:disabled { opacity: 0.55; cursor: not-allowed; }
.rating-controls button:focus-visible, .rating-controls select:focus-visible {
  outline: 3px solid #1b664a;
  outline-offset: 3px;
}
</style>
