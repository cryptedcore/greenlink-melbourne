<template>
  <div class="app-shell">
    <header class="site-header">
      <div class="header-inner">
        <RouterLink class="brand" to="/">
          GreenLink Melbourne
        </RouterLink>

        <nav class="main-nav">
         <RouterLink to="/">Home</RouterLink>
         <RouterLink to="/projects">Projects</RouterLink>
         <RouterLink to="/volunteer">Volunteer</RouterLink>
         <RouterLink to="/register">Register</RouterLink>
         <RouterLink to="/login">Login</RouterLink>
        </nav>
      </div>
    </header>

    <RouterView />

    <footer class="site-footer">
      GreenLink Melbourne — Supporting greener communities.
    </footer>
  </div>
</template>
