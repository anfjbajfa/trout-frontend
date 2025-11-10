<template>
  <div id="layout">
    <header class="app-header">
      <h2 class="app-title">Welcome to the App</h2>
    </header>

    <main class="main-content">
      <RouterLink to="/map" class="cta-button">Explore the Map</RouterLink>

      <div class="info-card">
        <h3>Before You Begin</h3>
        <p>Here are a few tips to help you get the most out of the map:</p>
        <ol class="instructions-list">
          <li>
            If your filter returns no results, try using broader or more general search criteria.
          </li>
          <li>
            The <code>ease_use_code</code> is an attribute of the DNR Managed Land layer that indicates the accessibility of the land.
          </li>
          <li>
            After filtering, you can select an access point from the results. Please note that navigation accuracy may be affected by real-time events like road closures or heavy traffic.
          </li>
        </ol>
      </div>
    </main>

    <RouterView />
  </div>
</template>

<script setup>
import { RouterLink, RouterView } from 'vue-router'
</script>


<style scoped>
/* By adding "scoped", these styles will only apply to this component. */

/* --- Component-Specific Variables and Base Styles --- */
/* Variables and base styles are now attached to the component's root element */
#layout {
  --primary-color: #007bff;
  --primary-hover-color: #0056b3;
  --card-background-color: #ffffff;
  --text-color: #333;
  --border-color: #e0e0e0;
  --border-radius: 8px;

  /* Styles that were previously on 'body' are now here */
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji";
  color: var(--text-color);
  background-color: #f4f7f9; /* Local background for this view */
min-height: 100vh; 

  /* Layout styles that were already here */
  max-width: 900px;
  margin: 0 auto;
  padding: 20px; /* Applied padding here for the background color */
}

/* --- Layout within the Component --- */
.app-header {
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border-color);
  margin-bottom: 30px;
}

.app-title {
  font-size: 2em;
  color: var(--text-color);
  margin: 0;
}

.main-content {
  display: flex;
  flex-direction: column;
  gap: 30px;
  height:100%
}

/* --- Component Styles --- */
.cta-button {
  display: inline-block;
  padding: 12px 25px;
  background-color: var(--primary-color);
  color: white;
  text-decoration: none;
  font-weight: bold;
  border-radius: var(--border-radius);
  text-align: center;
  font-size: 1.1em;
  transition: background-color 0.3s ease;
  align-self: flex-start; /* Aligns button to the left */
}

.cta-button:hover {
  background-color: var(--primary-hover-color);
}

.info-card {
  background-color: var(--card-background-color);
  border: 1px solid var(--border-color);
  border-radius: var(--border-radius);
  padding: 25px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
}

.info-card h3 {
  margin-top: 0;
  font-size: 1.5em;
}

.info-card p {
  color: #555;
  margin-bottom: 20px;
}

.instructions-list {
  padding-left: 20px; /* Indent the list numbers */
  line-height: 1.6;
}

.instructions-list li {
  margin-bottom: 15px; /* Space between list items */
}

.instructions-list li:last-child {
  margin-bottom: 0;
}

/* Style for the code tag */
code {
  background-color: #eef1f3;
  padding: 2px 6px;
  border-radius: 4px;
  font-family: "Courier New", Courier, monospace;
}
</style>