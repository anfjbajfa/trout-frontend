<template>
  <div>
    <div class="filtering-widget-container">
      <div v-if="!isSearching && !noResultsFound && !searchError">
        <button @click="openModal">Start Filtering</button>
      </div>

      <div v-if="isSearching" class="status-indicator">
        <div class="spinner"></div>
        Searching...
      </div>

      <div v-if="noResultsFound" class="status-indicator no-results">
        <p>No matching locations found.</p>
        <button @click="research">Search Again</button>
      </div>
      
      <div v-if="searchError" class="status-indicator error">
        <p>{{ searchError }}</p>
        <button @click="research">Try Again</button>
      </div>
    </div>

    <FilterModal 
      v-if="isModalOpen" 
      @close="closeModal" 
      @apply="handleApplyFilters"
    />
  </div>
</template>

<script setup>
import { ref } from 'vue';
import FilterModal from './FilterModal.vue';

// --- State Management ---
const isModalOpen = ref(false);
const isSearching = ref(false);       // New state for loading status
const noResultsFound = ref(false);    // New state for "no results"
const searchError = ref(null);        // New state for errors

// This emit is for sending the results to a parent component (e.g., the map)
const emit = defineEmits(['update-locations','clear-results']);

// --- Modal Handling ---
const openModal = () => {
  emit('clear-results');
  isModalOpen.value = true;
};

const closeModal = () => {
  isModalOpen.value = false;
};

// --- Geolocation Function (unchanged) ---
function getCurrentLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      // Browser doesn't support geolocation at all, reject.
      return reject(new Error('Geolocation is not supported by your browser.'));
    }

    const fallbackLocation = {
      lat: 43.073051,
      lng: -89.401230,
    };

    const options = {
      enableHighAccuracy: true,
      timeout: 6000, // 8-second timeout
      maximumAge: 0,
    };

    navigator.geolocation.getCurrentPosition(
      // Success Callback
      (position) => {
        console.log("Successfully retrieved user's location.");
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      // Error Callback
      (error) => {
        // --- THIS IS THE KEY CHANGE ---
        // Check if the error is a timeout
        if (error.code === error.TIMEOUT) {
          console.warn("Geolocation timed out. Using fallback coordinates.");
          // On timeout, resolve with the fallback location instead of rejecting.
          resolve(fallbackLocation); 
        } else {
          // For other errors (like permission denied), still show an error.
          console.error("Geolocation error:", error.message);
          reject(new Error('Location access was denied or is unavailable. Please check browser settings.'));
        }
      },
      options
    );
  });
}
// --- Main Logic for Applying Filters ---
const handleApplyFilters = async (filters) => {
  // Close the modal first for a better UX
  closeModal(); 
  
  // Reset previous states and start searching
  isSearching.value = true;
  noResultsFound.value = false;
  searchError.value = null;

  try {
    const start = Date.now()
    const location = await getCurrentLocation();
    const end = Date.now()
    console.log(`gps timing:${end-start} 毫秒`)
    const requestBodyPayload = { ...filters, location };
    
    const response = await fetch('/api/filter-locations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBodyPayload),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const results = await response.json();
    console.log("Received results from backend:", results);

    
    // Check if the results array (features) is empty
    if (results.features && results.features.length === 0) {
      noResultsFound.value = true;
    } else {
      // If we have results, emit them to the parent component
      emit('update-locations', results.features);
    }

  } catch (error) {
    console.error("Failed to fetch filter results:", error);
    searchError.value = "An error occurred during the search.";
  } finally {
    // IMPORTANT: Always stop the searching state
    isSearching.value = false;
  }
};

// --- Function to handle "Search Again" button click ---
const research = () => {
  noResultsFound.value = false;
  searchError.value = null;
  openModal(); // Re-open the filter modal
};
</script>

<style scoped>
/* Original styles for the container and button */
.filtering-widget-container {
  position: fixed;
  bottom: 20px;
  right: 20px;
  z-index: 1000;
}

.filtering-widget-container button {
  padding: 12px 24px;
  font-size: 1rem;
  background-color: #2876a7;
  color: white;
  border: none;
  border-radius: 5px;
  box-shadow: 0 2px 5px rgba(0,0,0,0.2);
  cursor: pointer;
}

/* --- New Styles for Status Indicators --- */
.status-indicator {
  padding: 12px 24px;
  background-color: white;
  border-radius: 5px;
  box-shadow: 0 2px 5px rgba(0,0,0,0.2);
  display: flex;
  align-items: center;
  gap: 10px;
}

.status-indicator.no-results, .status-indicator.error {
  flex-direction: column;
  text-align: center;
}
.status-indicator.no-results button, .status-indicator.error button {
  background-color: #6c757d;
}

.status-indicator.error {
  color: #dc3545; /* Red for errors */
}

.status-indicator p {
  margin: 0 0 10px 0;
}

.spinner {
  border: 4px solid #f3f3f3; /* Light grey */
  border-top: 4px solid #2876a7; /* Blue */
  border-radius: 50%;
  width: 20px;
  height: 20px;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
</style>