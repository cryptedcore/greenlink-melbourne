import { createRouter, createWebHistory } from 'vue-router'

import HomeView from '../views/HomeView.vue'
import ProjectView from '../views/ProjectView.vue'
import VolunteerView from '../views/VolunteerView.vue'
import RegisterView from '../views/RegisterView.vue'
import LoginView from '../views/LoginView.vue'
import AdminView from '../views/AdminView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),

  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView
    },

    {
      path: '/projects',
      name: 'projects',
      component: ProjectView
    },

    {
      path: '/volunteer',
      name: 'volunteer',
      component: VolunteerView
    },

    {
      path: '/register',
      name: 'register',
      component: RegisterView
    },

    {
      path: '/login',
      name: 'login',
      component: LoginView
    },

    {
      path: '/admin',
      name: 'admin',
      component: AdminView,
      meta: {
        requiresAdmin: true
      }
    }
  ]
})

router.beforeEach((to) => {
  if (!to.meta.requiresAdmin) {
    return true
  }

  const savedUser = localStorage.getItem('greenlinkCurrentUser')

  if (!savedUser) {
    return '/login'
  }

  const currentUser = JSON.parse(savedUser)

  if (currentUser.role !== 'admin') {
    return '/'
  }

  return true
})

export default router