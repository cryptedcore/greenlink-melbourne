<script setup>
import { computed, reactive, ref, watch } from 'vue'

// Each page supplies its own rows and column descriptions.
const props = defineProps({
  tableId: { type: String, required: true },
  caption: { type: String, required: true },
  rows: { type: Array, required: true },
  columns: { type: Array, required: true }
})

const search = ref('')
const columnFilters = reactive({})
const sortKey = ref(props.columns[0]?.key ?? '')
const sortDirection = ref('asc')
const currentPage = ref(1)
const pageSize = 10
const collator = new Intl.Collator('en-AU', {
  numeric: true,
  sensitivity: 'base'
})

const displayValue = (row, column) => {
  const value = row[column.key]
  if (value === null || value === undefined) return '—'
  if (column.type === 'date') {
    const date = new Date(value)
    return Number.isNaN(date.getTime())
      ? '—'
      : date.toLocaleString('en-AU', {
          dateStyle: 'short',
          timeStyle: 'short'
        })
  }
  return String(value)
}

// Apply all searches before sorting and selecting a page.
const filteredRows = computed(() => {
  const term = search.value.trim().toLowerCase()
  return props.rows.filter((row) => {
    const matchesSearch = !term || props.columns.some((column) =>
      displayValue(row, column).toLowerCase().includes(term)
    )
    const matchesColumns = props.columns.every((column) => {
      const filter = (columnFilters[column.key] ?? '').trim().toLowerCase()
      return !filter || displayValue(row, column).toLowerCase().includes(filter)
    })
    return matchesSearch && matchesColumns
  })
})

const sortedRows = computed(() => {
  const column = props.columns.find((item) => item.key === sortKey.value)
  if (!column) return [...filteredRows.value]
  const direction = sortDirection.value === 'asc' ? 1 : -1

  // Copy the array so that sorting does not change the parent's data.
  return [...filteredRows.value].sort((left, right) => {
    const a = left[column.key]
    const b = right[column.key]
    const aMissing = a === null || a === undefined
    const bMissing = b === null || b === undefined
    if (aMissing || bMissing) {
      return aMissing === bMissing ? 0 : aMissing ? 1 : -1
    }
    const comparison = column.type === 'number' || column.type === 'date'
      ? Number(a) - Number(b)
      : collator.compare(String(a), String(b))
    return comparison * direction
  })
})

const totalPages = computed(() =>
  Math.max(1, Math.ceil(sortedRows.value.length / pageSize))
)
const page = computed(() => Math.min(currentPage.value, totalPages.value))
const visibleRows = computed(() =>
  sortedRows.value.slice((page.value - 1) * pageSize, page.value * pageSize)
)
const firstRecord = computed(() =>
  sortedRows.value.length ? (page.value - 1) * pageSize + 1 : 0
)
const lastRecord = computed(() =>
  Math.min(page.value * pageSize, sortedRows.value.length)
)

watch(filteredRows, () => {
  currentPage.value = 1
})

const sortBy = (key) => {
  sortDirection.value = sortKey.value === key && sortDirection.value === 'asc'
    ? 'desc'
    : 'asc'
  sortKey.value = key
  currentPage.value = 1
}

const clearFilters = () => {
  search.value = ''
  currentPage.value = 1
  Object.keys(columnFilters).forEach((key) => {
    columnFilters[key] = ''
  })
}

const ariaSort = (key) => sortKey.value !== key
  ? 'none'
  : sortDirection.value === 'asc' ? 'ascending' : 'descending'
</script>

<template>
  <section class="interactive-table" :aria-label="caption">
    <div class="table-toolbar">
      <div class="table-search">
        <label :for="`${tableId}-search`">Search all columns</label>
        <input :id="`${tableId}-search`" v-model="search" type="search" />
      </div>
      <button class="primary-button" type="button" @click="clearFilters">
        Clear filters
      </button>
    </div>

    <div class="table-scroll" tabindex="0" :aria-label="`${caption}, scroll if needed`">
      <table>
        <caption>{{ caption }}</caption>
        <thead>
          <tr>
            <th
              v-for="column in columns"
              :key="column.key"
              scope="col"
              :aria-sort="ariaSort(column.key)"
            >
              <button class="sort-button" type="button" @click="sortBy(column.key)">
                {{ column.label }}
                <span aria-hidden="true">
                  {{ sortKey === column.key ? (sortDirection === 'asc' ? '▲' : '▼') : '↕' }}
                </span>
              </button>
            </th>
          </tr>
          <tr>
            <td v-for="column in columns" :key="column.key">
              <input
                v-model="columnFilters[column.key]"
                type="search"
                :aria-label="`Search ${column.label}`"
                :placeholder="`Search ${column.label}`"
              />
            </td>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in visibleRows" :key="row.id">
            <td v-for="column in columns" :key="column.key">
              {{ displayValue(row, column) }}
            </td>
          </tr>
          <tr v-if="visibleRows.length === 0">
            <td :colspan="columns.length">No matching records.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="table-footer">
      <p role="status">
        Showing {{ firstRecord }}–{{ lastRecord }} of {{ sortedRows.length }} records
      </p>
      <nav class="pagination" :aria-label="`${caption} pages`">
        <button
          class="primary-button"
          type="button"
          :disabled="page === 1"
          @click="currentPage = page - 1"
        >Previous</button>
        <span>Page {{ page }} of {{ totalPages }}</span>
        <button
          class="primary-button"
          type="button"
          :disabled="page === totalPages"
          @click="currentPage = page + 1"
        >Next</button>
      </nav>
    </div>
  </section>
</template>

<style scoped>
.table-toolbar, .table-footer, .pagination {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
}
.table-toolbar, .table-footer { justify-content: space-between; }
.table-search { flex: 1; max-width: 28rem; }
.table-search label { display: block; margin-bottom: 0.4rem; font-weight: 700; }
input {
  box-sizing: border-box;
  width: 100%;
  min-height: 44px;
  padding: 0.6rem;
  border: 1px solid #729383;
  border-radius: 6px;
  color: #173e30;
  background: white;
  font: inherit;
}
.table-scroll { overflow-x: auto; margin-top: 1rem; }
table { width: 100%; min-width: 760px; border-collapse: collapse; }
caption { text-align: left; padding: 0.8rem 0; font-weight: 700; }
th, td { padding: 0.7rem; text-align: left; border-bottom: 1px solid #c5d8cf; }
th { background: #e8f1ec; }
td input { min-width: 8rem; }
.sort-button {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #173e30;
  font: inherit;
  font-weight: 700;
  text-align: left;
  cursor: pointer;
}
button:disabled { opacity: 0.55; cursor: not-allowed; }
button:focus-visible, input:focus-visible, .table-scroll:focus-visible {
  outline: 3px solid #1b664a;
  outline-offset: 3px;
}
</style>
