<template>
  <div v-if="results && results.length > 0" class="sidebar-container">
    
    <div class="results-sidebar" :class="{ 'is-collapsed': isCollapsed }">
      <div class="sidebar-header">
        <h3>{{ results.length }} Results Found</h3>
        <button @click="clearResults" class="clear-button" title="Clear results">
          Clear
        </button>
      </div>
      <ul class="results-list">
        <li 
          v-for="location in results" 
          :key="location.properties.objectid"
          class="result-item"
          @click="selectLocation(location)"
        >
          <div class="item-title">{{ location.properties.boat_landing_name || 'Unnamed Location' }}</div>
          <div class="item-details">
            Coords: {{ formatCoordinates(location.geometry.coordinates) }}
          </div>
        </li>
      </ul>
    </div>

    <button @click="toggleSidebar" class="toggle-button" :class="{ 'is-collapsed': isCollapsed }">
      {{ isCollapsed ? '»' : '«' }}
    </button>

  </div>
</template>

<script setup>
import { ref } from 'vue';

// define props to accept the data from parent
defineProps({
  results: {
    type: Array,
    required: true
  }
});


const isCollapsed = ref(false);

const toggleSidebar = () => {
  isCollapsed.value = !isCollapsed.value;
};

// Define emit to send events to the parent component
const emit = defineEmits(['location-selected','clear-results']);


const selectLocation = (location) => {
  emit('location-selected', location);
  isCollapsed.value = true;
};

const clearResults = ()=>{
    emit('clear-results');
    isCollapsed.value = true; 
}

// Helper function: Format coordinates to 4 decimal places
const formatCoordinates = (coords) => {
  if (!Array.isArray(coords) || coords.length < 2) {
    return 'N/A';
  }
  return `${coords[1].toFixed(4)}, ${coords[0].toFixed(4)}`; // lat, lng
};
</script>

<style scoped>
.sidebar-container {
  position: fixed;
  top: 0;
  left: 0;
  height: 100vh;
  z-index: 1001; 
  pointer-events: none;
}


.results-sidebar {
  width: 350px; 
  height: 100%;
  background-color: white;
  box-shadow: 2px 0 10px rgba(0,0,0,0.1);
  display: flex;
  flex-direction: column;
  position: absolute;
  top: 0;
  left: 0;
  transition: transform 0.3s ease-in-out;
  transform: translateX(0);
  pointer-events: auto;
}


.results-sidebar.is-collapsed {
  transform: translateX(-100%);
}


.toggle-button {
  position: absolute;
  bottom: 0;
  left: 100%;
  transform: translateY(-50%);
  width: 25px;
  height: 60px;
  background-color: #2876a7;
  color: white;
  border: none;
  border-top-right-radius: 8px;
  border-bottom-right-radius: 8px;
  cursor: pointer;
  display: flex;
  justify-content: center;
  align-items: center;
  font-size: 1.2rem;
  font-weight: bold;
  box-shadow: 2px 0 5px rgba(0,0,0,0.2);
  transition: background-color 0.2s, left 0.3s ease-in-out;
  pointer-events: auto; 
  z-index: 1; 
}

.toggle-button:hover {
  background-color: #1f5a81;
}


.toggle-button.is-collapsed {
  left: 0;
}


@media (max-width: 768px) {
  .results-sidebar {
    width: 280px; 
  }

  .toggle-button.is-collapsed {
    left: 0; 
  }
}



.sidebar-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px;
  border-bottom: 1px solid #eee;
  background-color: #f8f9fa;
  flex-shrink: 0;
}



.clear-button {
  background-color: #e9ecef;
  border: 1px solid #ced4da;
  color: #495057;
  padding: 4px 12px;
  font-size: 0.85rem;
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 0.2s, border-color 0.2s;
}

.clear-button:hover {
  background-color: #d8dde2;
  border-color: #b9bfc6;
}

.sidebar-header h3 {
  margin: 0;
  font-size: 1.1rem;
  color: #333;
}

.results-list {
  list-style: none;
  padding: 0;
  margin: 0;
  overflow-y: auto;
  flex-grow: 1;
}

.result-item {
  padding: 15px;
  border-bottom: 1px solid #eee;
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.result-item:hover {
  background-color: #f0f5ff;
}

.item-title {
  font-weight: bold;
  color: #2876a7;
  margin-bottom: 5px;
}

.item-details {
  font-size: 0.9rem;
  color: #6c757d;
}
</style>