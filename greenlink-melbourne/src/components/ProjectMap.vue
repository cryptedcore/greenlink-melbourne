<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const props = defineProps({ projects: { type: Array, required: true } })

// Approximate suburb positions for the existing demonstration listings, not event venues.
// Leaflet uses [latitude, longitude]; the routing API expects longitude first.
const suburbCoordinates = {
  Carlton: [-37.7999, 144.9707],
  'Yarra Bend': [-37.7994, 145.0117],
  Richmond: [-37.8190, 145.0020],
  Fitzroy: [-37.7981, 144.9789],
  Brunswick: [-37.7677, 144.9611],
  'St Kilda': [-37.8676, 144.9809],
  Footscray: [-37.8008, 144.8994],
  Docklands: [-37.8150, 144.9460],
  Kensington: [-37.7944, 144.9305],
  Collingwood: [-37.8024, 144.9884],
  'North Melbourne': [-37.7990, 144.9460],
  Southbank: [-37.8247, 144.9622]
}

const startingPoints = [
  { id: 'flinders', name: 'Flinders Street Station', latlng: [-37.8183, 144.9671] },
  { id: 'southern-cross', name: 'Southern Cross Station', latlng: [-37.8181, 144.9525] },
  { id: 'melbourne-central', name: 'Melbourne Central Station', latlng: [-37.8109, 144.9628] }
]

const mapContainer = ref(null)
const searchQuery = ref('')
const startingPointId = ref('flinders')
const selectedProjectId = ref(null)
const isRouting = ref(false)
const routeSummary = ref(null)
const routeError = ref('')
const mapError = ref('')
const tileWarning = ref(false)
const mapReady = ref(false)

const mappedProjects = computed(() => props.projects
  .filter((project) => suburbCoordinates[project.place])
  .map((project) => ({
    id: project.id,
    title: project.title,
    place: project.place,
    latlng: suburbCoordinates[project.place]
  })))

const filteredProjects = computed(() => {
  const terms = searchQuery.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return mappedProjects.value.filter((project) => {
    const text = `${project.title} ${project.place}`.toLowerCase()
    return terms.every((term) => text.includes(term))
  })
})

const selectedProject = computed(() =>
  filteredProjects.value.find((project) => project.id === selectedProjectId.value))
const startingPoint = computed(() =>
  startingPoints.find((point) => point.id === startingPointId.value))

// Keep Leaflet's objects outside Vue's deep reactive proxies.
let map
let projectLayer
let routeLayer
let routeController
let requestVersion = 0
let lastRequestAt = 0
let disposed = false
const projectMarkers = new Map()

const clearRoute = () => {
  requestVersion += 1
  routeController?.abort()
  routeController = undefined
  routeLayer?.clearLayers()
  isRouting.value = false
  routeSummary.value = null
  routeError.value = ''
}

const renderProjectMarkers = () => {
  if (!map) return
  projectLayer.clearLayers()
  projectMarkers.clear()

  for (const project of filteredProjects.value) {
    const selected = project.id === selectedProjectId.value
    const marker = L.circleMarker(project.latlng, {
      radius: selected ? 10 : 7,
      color: selected ? '#123e2c' : '#267a55',
      weight: 3,
      fillColor: selected ? '#ffce56' : '#55af82',
      fillOpacity: 1
    }).addTo(projectLayer)

    // Text nodes prevent project names from being interpreted as popup HTML.
    const popup = document.createElement('div')
    const title = document.createElement('strong')
    title.textContent = project.title
    const place = document.createElement('div')
    place.textContent = `${project.place} — approximate demonstration location`
    popup.append(title, place)
    marker.bindPopup(popup)
    marker.on('click', () => { selectedProjectId.value = project.id })
    projectMarkers.set(project.id, marker)
  }
}

const fitVisibleProjects = () => {
  if (!map || !filteredProjects.value.length) return
  map.fitBounds(L.latLngBounds(filteredProjects.value.map((project) => project.latlng)), {
    padding: [35, 35], maxZoom: 14, animate: false
  })
}

watch(filteredProjects, (projects) => {
  clearRoute()
  if (!projects.some((project) => project.id === selectedProjectId.value)) {
    selectedProjectId.value = projects[0]?.id ?? null
  }
  renderProjectMarkers()
  fitVisibleProjects()
}, { immediate: true })

watch(selectedProjectId, () => {
  clearRoute()
  renderProjectMarkers()
  if (map && selectedProject.value) {
    map.panTo(selectedProject.value.latlng, { animate: false })
    projectMarkers.get(selectedProjectId.value)?.openPopup()
  }
})

watch(startingPointId, clearRoute)

const showAllProjects = () => {
  searchQuery.value = ''
  clearRoute()
  fitVisibleProjects()
}

const findRoute = async () => {
  if (!map || !selectedProject.value || !startingPoint.value || isRouting.value) return
  // Requests happen only on submit, with a short gap to respect the public demo service.
  if (Date.now() - lastRequestAt < 1200) {
    routeError.value = 'Please wait a moment before requesting another route.'
    return
  }

  clearRoute()
  const version = requestVersion
  const destination = selectedProject.value
  const origin = startingPoint.value
  const controller = new AbortController()
  routeController = controller
  isRouting.value = true
  lastRequestAt = Date.now()
  let timedOut = false
  const timeout = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, 15000)

  try {
    const coordinates = [origin.latlng, destination.latlng]
      .map(([latitude, longitude]) => `${longitude},${latitude}`).join(';')
    const url = `https://router.project-osrm.org/route/v1/driving/${coordinates}` +
      '?overview=full&geometries=geojson&steps=false'
    const response = await fetch(url, { signal: controller.signal, credentials: 'omit' })
    if (!response.ok) throw new Error('Routing service unavailable')
    const data = await response.json()
    if (disposed || version !== requestVersion) return
    if (data.code === 'NoRoute' || data.code === 'NoSegment') {
      routeError.value = 'No driving route was found. Please choose another project or starting point.'
      return
    }

    const route = data.routes?.[0]
    const coordinatesValid = route?.geometry?.type === 'LineString' &&
      Array.isArray(route.geometry.coordinates) && route.geometry.coordinates.length >= 2 &&
      route.geometry.coordinates.every((point) => Array.isArray(point) && point.length >= 2 &&
        Number.isFinite(point[0]) && Number.isFinite(point[1]))
    if (data.code !== 'Ok' || !coordinatesValid ||
      !Number.isFinite(route.distance) || route.distance < 0 ||
      !Number.isFinite(route.duration) || route.duration < 0) {
      throw new Error('Invalid routing response')
    }

    const line = L.geoJSON(route.geometry, {
      style: { color: '#1558a6', weight: 5, opacity: 0.9 }
    }).addTo(routeLayer)
    L.circleMarker(origin.latlng, {
      radius: 8, color: '#1558a6', fillColor: '#fff', fillOpacity: 1, weight: 3
    }).bindTooltip(origin.name).addTo(routeLayer)
    map.fitBounds(line.getBounds(), { padding: [35, 35], maxZoom: 15, animate: false })
    routeSummary.value = {
      origin: origin.name,
      destination: destination.title,
      place: destination.place,
      distance: (route.distance / 1000).toFixed(1),
      minutes: Math.max(1, Math.ceil(route.duration / 60))
    }
  } catch {
    if (disposed || version !== requestVersion) return
    routeLayer?.clearLayers()
    routeError.value = timedOut
      ? 'The routing service took too long. Please try again.'
      : 'Unable to load the driving route. Check your connection and try again.'
  } finally {
    clearTimeout(timeout)
    if (!disposed && version === requestVersion) {
      routeController = undefined
      isRouting.value = false
    }
  }
}

onMounted(() => {
  try {
    map = L.map(mapContainer.value, { scrollWheelZoom: false })
      .setView([-37.8136, 144.9631], 12)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).on('tileerror', () => { tileWarning.value = true }).addTo(map)
    projectLayer = L.layerGroup().addTo(map)
    routeLayer = L.layerGroup().addTo(map)
    renderProjectMarkers()
    fitVisibleProjects()
    mapReady.value = true
  } catch {
    mapError.value = 'The map could not be displayed. Please refresh the page.'
  }
})

onBeforeUnmount(() => {
  disposed = true
  clearRoute()
  map?.remove()
  map = undefined
})
</script>

<template>
  <section class="form-panel project-map-panel" aria-labelledby="project-map-heading">
    <h3 id="project-map-heading">Explore projects on the map</h3>
    <p>Search our demonstration projects and plan a driving route from a Melbourne station.</p>
    <p id="map-location-note" class="map-note">
      Markers show approximate suburb locations, not confirmed event venues.
      Routes and travel times are estimates and do not include live traffic.
    </p>

    <div class="map-search">
      <div class="form-group">
        <label for="map-project-search">Search project name or suburb</label>
        <input id="map-project-search" v-model="searchQuery" type="search"
          placeholder="Try Carlton or tree planting" aria-controls="map-project-results" />
      </div>
      <button type="button" class="secondary-button" @click="showAllProjects">Show all projects</button>
    </div>
    <p role="status" class="map-count">
      {{ filteredProjects.length }} of {{ mappedProjects.length }} projects match your search.
    </p>

    <form class="route-form" @submit.prevent="findRoute">
      <div class="form-group">
        <label for="map-starting-point">Starting location</label>
        <select id="map-starting-point" v-model="startingPointId">
          <option v-for="point in startingPoints" :key="point.id" :value="point.id">
            {{ point.name }}
          </option>
        </select>
      </div>
      <div class="form-group">
        <label for="map-destination">Destination project</label>
        <select id="map-destination" v-model="selectedProjectId" :disabled="!filteredProjects.length">
          <option v-if="!filteredProjects.length" :value="null">No matching projects</option>
          <option v-for="project in filteredProjects" :key="project.id" :value="project.id">
            {{ project.title }} — {{ project.place }}
          </option>
        </select>
      </div>
      <div class="route-actions">
        <button type="submit" class="primary-button"
          :disabled="!mapReady || !selectedProject || isRouting" :aria-busy="isRouting">
          {{ isRouting ? 'Finding route…' : 'Show driving route' }}
        </button>
        <button type="button" class="secondary-button" @click="clearRoute">Clear route</button>
      </div>
    </form>

    <p v-if="mapError" class="error-message" role="alert">{{ mapError }}</p>
    <p v-if="tileWarning" class="map-note" role="status">
      Some map tiles could not load. You can still select a project and request a route.
    </p>
    <div ref="mapContainer" class="project-map" role="region"
      aria-label="Map of demonstration GreenLink projects in Melbourne"
      aria-describedby="map-location-note" />

    <div class="route-status" aria-live="polite" aria-atomic="true">
      <p v-if="isRouting">Finding a driving route…</p>
      <div v-if="routeSummary" class="route-summary">
        <strong>{{ routeSummary.origin }} → {{ routeSummary.destination }}</strong>
        <p>{{ routeSummary.place }} · {{ routeSummary.distance }} km · approximately {{ routeSummary.minutes }} minutes driving</p>
      </div>
      <p v-if="routeError" class="error-message">{{ routeError }}</p>
    </div>

    <div id="map-project-results" class="map-results">
      <p v-if="!filteredProjects.length">No projects match. Try another project name or suburb.</p>
      <ul v-else aria-label="Matching projects">
        <li v-for="project in filteredProjects" :key="project.id">
          <button type="button" class="project-result"
            :aria-pressed="project.id === selectedProjectId" @click="selectedProjectId = project.id">
            <strong>{{ project.title }}</strong><span>{{ project.place }}</span>
          </button>
        </li>
      </ul>
    </div>
    <p class="map-credit">
      Routing: <a href="https://project-osrm.org/">OSRM</a> using
      <a href="https://www.openstreetmap.org/copyright">OpenStreetMap data</a>.
      <a href="https://www.openstreetmap.org/fixthemap">Report a map issue</a>.
    </p>
  </section>
</template>

<style scoped>
.project-map-panel { max-width: none; margin-top: 2rem; }
.project-map-panel h3 { margin-top: 0; }
.map-note, .map-credit { font-size: 0.9rem; line-height: 1.5; }
.map-search { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 1rem; align-items: end; }
.map-count { margin: 0.75rem 0 1.25rem; }
.route-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; margin-bottom: 1.25rem; }
.route-actions { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 0.75rem; }
.project-map { height: 400px; width: 100%; border: 1px solid #aebdb3; border-radius: 8px; isolation: isolate; z-index: 0; }
.secondary-button { padding: 11px 16px; border: 1px solid #267a55; border-radius: 8px; background: white; color: #174c38; font: inherit; font-weight: 700; cursor: pointer; }
.secondary-button:hover { background: #e7f2ec; }
.project-map-panel button, .project-map-panel select, .project-map-panel input { min-height: 44px; }
.project-map-panel button:disabled { opacity: 0.6; cursor: not-allowed; }
.project-map-panel button:focus-visible, .project-map-panel a:focus-visible { outline: 3px solid #1558a6; outline-offset: 3px; }
.route-status { margin-top: 1rem; }
.route-summary { background: #e7f2ec; border-left: 4px solid #267a55; padding: 1rem; border-radius: 4px; }
.route-summary p { margin: 0.5rem 0 0; }
.map-results ul { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.75rem; }
.project-result { width: 100%; height: 100%; display: grid; gap: 0.35rem; text-align: left; border: 1px solid #aebdb3; border-radius: 7px; padding: 0.75rem; background: white; color: #18392b; font: inherit; cursor: pointer; }
.project-result[aria-pressed="true"] { background: #e7f2ec; border: 2px solid #267a55; padding: calc(0.75rem - 1px); }
.project-result span { font-size: 0.9rem; }
.map-credit { margin-bottom: 0; }
@media (max-width: 700px) {
  .map-search, .route-form { grid-template-columns: minmax(0, 1fr); }
  .map-results ul { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 420px) {
  .map-results ul { grid-template-columns: minmax(0, 1fr); }
}
</style>
