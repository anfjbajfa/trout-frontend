<template>
  <div class="modal-overlay" @click.self="close">
    <div class="modal-content" @keydown.esc.prevent="close">
      <div class="modal-header">
        <h2>Set Filtering Criteria</h2>
        <button class="close-button" @click="close" aria-label="Close">&times;</button>
      </div>

      <form @submit.prevent="applyFilters">
        <!-- === DNR Managed Land (multi-select dropdown with checkboxes) === -->
        <fieldset class="dnr-fieldset">
          <legend>DNR Managed Land</legend>

          <label for="ease-use-code" class="subtitle">Ease_Use_Code</label>

          <!-- custom multi-select dropdown -->
          <div class="multi-select" ref="dropdownRef">
            <button
              type="button"
              class="multi-select-control"
              @click="toggleDropdown"
              :aria-expanded="isOpen.toString()"
            >
              <span class="selected-text">
                <template v-if="filters.easeUseCodes.length">
                  {{ filters.easeUseCodes.join(', ') }}
                </template>
                <template v-else>
                  Select Code
                </template>
              </span>
              
            </button>

            <!-- dropdown panel -->
            <div v-show="isOpen" class="dropdown-panel" @click.stop>
              <div class="options-list">
                <label
                  v-for="opt in options"
                  :key="opt.value"
                  class="option-label"
                >
                  <input
                    type="checkbox"
                    :value="opt.value"
                    v-model="filters.easeUseCodes"
                  />
                  <span class="opt-value">{{ opt.value }}</span>
                  <span class="opt-desc">{{ opt.text }}</span>
                </label>
              </div>

            </div>
          </div>

          <p class="description">
            Search parcels with these codes (numbers only) that intersect with public boat access points.
          </p>
        </fieldset>

        <!-- other fields unchanged (but using filters.easeUseCodes as array) -->
        <fieldset>
          <legend>Proximity to Impaired Lakes</legend>
          <label for="distance" class="subtitle">Located outside a distance of:</label>
          <div class="input-group">
            <input id="distance" type="number" v-model.number="filters.distanceFromLakes.distance" min="0">
            <span>meters</span>
          </div>
        </fieldset>

        <fieldset>
          <legend>Trout Stream Class</legend>
          <p class="subtitle">Quality requirement for trout stream:</p>
          <div class="checkbox-group">
            <label>
              <input type="checkbox" value="CLASS I" v-model="filters.troutStreamClasses">
              Class One
            </label>
            <label>
              <input type="checkbox" value="CLASS II" v-model="filters.troutStreamClasses">
              Class Two
            </label>
            <label>
              <input type="checkbox" value="CLASS III" v-model="filters.troutStreamClasses">
              Class Three
            </label>
          </div>
        </fieldset>

        <div class="modal-footer">
         
          <button type="submit" class="btn-primary">Apply Filters</button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';

const emit = defineEmits(['close', 'apply']);

// option list: keep full text but values are numeric strings
const options = [
  { value: '1111', text: 'Parcel open to public access' },
  { value: '1211', text: 'Parcel open to passive use, hunting and trapping (no fishing)' },
  { value: '1121', text: 'Parcel open to passive use, fishing and trapping (no hunting)' },
  { value: '1112', text: 'Parcel open to passive use, hunting and fishing (no trapping)' },
  { value: '1122', text: 'Parcel open to passive use and fishing' },
  { value: '1222', text: 'Parcel open for passive use only' },
  { value: '2111', text: 'Parcel open to hunting, fishing and trapping' },
  { value: '2211', text: 'Parcel open to hunting and trapping' },
  { value: '2122', text: 'Parcel open to fishing only' },
  { value: '2212', text: 'Parcel open to hunting only' },
];

// reactive filters state: easeUseCodes is an array of numeric strings
const filters = ref({
  easeUseCodes: [],
  distanceFromLakes: {
    distance: 1000,
  },
  troutStreamClasses: []
});

const isOpen = ref(false);
const dropdownRef = ref(null);

const toggleDropdown = () => {
  isOpen.value = !isOpen.value;
};

const closeDropdown = () => {
  isOpen.value = false;
};


const applyFilters = () => {
  if(filters.value.easeUseCodes.length===0||filters.value.troutStreamClasses.length===0){
    alert("The easeUseCodes or troutStreamClasses can not be empty")
    return
  }
  // Emit only the numeric codes for ease use (we already store just numbers)
  emit('apply', filters.value);
};

const close = () => {
  emit('close');
};

// click outside to close dropdown
const onDocumentClick = (e) => {
  const el = dropdownRef.value;
  if (!el) return;
  if (!el.contains(e.target)) {
    isOpen.value = false;
  }
};

onMounted(() => {
  document.addEventListener('click', onDocumentClick);
});

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick);
});
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.6);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1001;
}

.modal-content {
  background: white;
  padding: 24px;
  border-radius: 8px;
  box-shadow: 0 5px 15px rgba(0,0,0,0.3);
  width: 90%;
  max-width: 500px;
  max-height: 90vh;
  overflow-y: auto;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid #eee;
  padding-bottom: 16px;
  margin-bottom: 16px;
}

.modal-header h2 {
  margin: 0;
  font-size: 1.25rem;
}

.close-button {
  background: none;
  border: none;
  font-size: 2rem;
  cursor: pointer;
  color: #888;
}

form {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

fieldset {
  border: 1px solid #ddd;
  border-radius: 4px;
  padding: 16px;
}

legend {
  font-weight: bold;
  padding: 0 8px;
}

.subtitle {
  font-size: 1rem;
}

label {
  display: block;
  margin-bottom: 8px;
  font-weight: 500;
}

/* --- multi-select styles --- */
.multi-select {
  position: relative;
  width: 100%;
}

.multi-select-control {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  padding: 8px 10px;
  border: 1px solid #ccc;
  border-radius: 4px;
  background: white;
  cursor: pointer;
  text-align: left;
}

.multi-select-control:focus {
  outline: none;
  box-shadow: 0 0 0 3px rgba(0,123,255,0.12);
}

.selected-text {
  flex: 1;
  font-size: 0.95rem;
  color: #333;
}




.caret {
  margin-left: 6px;
  font-size: 0.8rem;
  color: #666;
}

/* dropdown panel */
.dropdown-panel {
  position: absolute;
  left: 0;
  right: 0;
  top: calc(100% + 6px);
  background: white;
  border: 1px solid #ddd;
  border-radius: 6px;
  box-shadow: 0 8px 20px rgba(0,0,0,0.12);
  z-index: 2000;
  padding: 10px;
  max-height: 220px;
  overflow-y: auto;
}

.options-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.option-label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-weight: normal;
  padding: 6px;
  border-radius: 4px;
}

.option-label:hover {
  background: #f7f7f7;
}

.opt-value {
  min-width: 40px;
}

.opt-desc {
  color: #666;
  font-size: 0.9rem;
}

/* panel actions */
.panel-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 1px;
}

/* other input styles kept similar to original */
input[type="number"], input[type="text"], select {
  width: 100%;
  padding: 8px;
  border: 1px solid #ccc;
  border-radius: 4px;
}

.input-group {
  display: flex;
  gap: 10px;
}

.input-group input {
  flex-grow: 1;
}

.checkbox-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.checkbox-group label {
  font-weight: normal;
}

.description {
  font-size: 0.875rem;
  color: #666;
  margin-top: 8px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 16px;
}

button {
  padding: 10px 20px;
  border-radius: 5px;
  border: none;
  cursor: pointer;
  font-size: 1rem;
}

.btn-primary {
  background-color: #007bff;
  color: white;
}

</style>
