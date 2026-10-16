import { createRouter, createWebHistory } from 'vue-router'

import HomeView from '../views/HomeView.vue'
import ProjectView from '../views/ProjectView.vue'
import VolunteerView from '../views/VolunteerView.vue'
import RegisterView from '../views/RegisterView.vue'
import LoginView from '../views/LoginView.vue'
import AdminView from '../views/AdminView.vue'
import { auth, db } from '../firebase.js'
import { doc, getDocFromServer } from 'firebase/firestore'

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

router.beforeEach(async (to) => {
  if (!to.meta.requiresAdmin) {
    return true
  }

  try {
    await auth.authStateReady()

    const user = auth.currentUser

    if (!user) {
      return '/login'
    }

    const profile = await getDocFromServer(
      doc(db, 'users', user.uid)
    )

    // Check that the account has not changed during the read.
    if (auth.currentUser?.uid !== user.uid) {
      return '/login'
    }

    if (!profile.exists() || profile.data().role !== 'admin') {
      return '/'
    }

    return true
  } catch (error) {
    console.error('Unable to check admin access:', error.code)
    return '/'
  }
})

export default router