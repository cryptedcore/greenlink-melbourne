<script setup>
import { ref } from 'vue'

const projects = ref([
  {
    id: 1,
    title: 'Community Tree Planting',
    place: 'Carlton',
    category: 'Tree Planting',
    date: '29 August 2026'
  },
  {
    id: 2,
    title: 'Native Habitat Restoration',
    place: 'Yarra Bend',
    category: 'Biodiversity',
    date: '5 September 2026'
  },
  {
    id: 3,
    title: 'Community Garden Working Bee',
    place: 'Richmond',
    category: 'Community Gardening',
    date: '12 September 2026'
  }
])
</script>

<template>
  <main>
    <h2>Urban Greening Projects</h2>

    <p>{{ projects.length }} projects available</p>

    <section
      v-for="project in projects"
      :key="project.id"
    >
      <h3>{{ project.title }}</h3>

      <p>Location: {{ project.place }}</p>
      <p>Category: {{ project.category }}</p>
      <p>Date: {{ project.date }}</p>
    </section>
  </main>
</template>