<template>
  <div ref="mapContainer" class="map-container">

    <ResultsSidebar :results="searchResults" @location-selected="handleLocationSelected"
      @clear-results="clearSearchResults" />
    <div v-if="!mapLoaded" class="loading-placeholder">
      <div class="spinner"></div>
      <p>Loading map...</p>
    </div>

    <div v-show="mapLoaded" id="map" class="map"></div>

  </div>


  <FilteringWidget @update-locations="handleUpdateLocations" @clear-results="clearSearchResults" />
</template>

<script setup>
import { ref, onMounted, onUnmounted, nextTick } from "vue";
import {
  TILEJSON_URL,
  PANE_NAME,
  makeOnlyLayer,
  propsToHTML,
  getFID,
  CLICK_STYLE,
  extractLatLngFromEvent
} from '../components/mapfunc';
import FilteringWidget from '../components/FilteringWidget.vue'
import ResultsSidebar from '../components/ResultsSidebar.vue';

const mapContainer = ref(null);
const mapLoaded = ref(false);
let map = null;
let observer = null;
let locateControl = null;
const userLocation = ref(null);

const searchResults = ref([]);
let resultsLayer = null;
let routingControl = null;

// loading relevant libs
const loadMapResources = async () => {
  try {
    const { default: L } = await import('leaflet');
    globalThis.L = L;

    await import('leaflet/dist/leaflet.css');
    const { default: iconRetinaUrl } = await import('leaflet/dist/images/marker-icon-2x.png');
    const { default: iconUrl } = await import('leaflet/dist/images/marker-icon.png');
    const { default: shadowUrl } = await import('leaflet/dist/images/marker-shadow.png');

    delete L.Icon.Default.prototype._getIconUrl;

    L.Icon.Default.mergeOptions({
      iconRetinaUrl: iconRetinaUrl,
      iconUrl: iconUrl,
      shadowUrl: shadowUrl,
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      popupAnchor: [1, -34],
      shadowSize: [41, 41],
      shadowAnchor: [12, 41]

    });
    await import('leaflet-control-geocoder');
    await import('leaflet-control-geocoder/dist/Control.Geocoder.css');

    const { LocateControl } = await import('leaflet.locatecontrol');
    await import('leaflet.locatecontrol/dist/L.Control.Locate.min.css');

    await import('leaflet.vectorgrid/dist/Leaflet.VectorGrid.bundled.js');

    await import('leaflet-routing-machine');
    await import('leaflet-routing-machine/dist/leaflet-routing-machine.css');


    return { L, LocateControl };
  } catch (error) {
    console.error('Failed to load map resources:', error);
    throw error;
  }
};

// IndexedDB helper (tile cache)
const openDB = () =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open("tileDB", 1);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains("tiles")) {
        db.createObjectStore("tiles", { keyPath: "id" });
      }
    };
    request.onsuccess = (e) => resolve(e.target.result);
    request.onerror = (e) => reject(e.target.error);
  });

const saveTile = async (id, blob) => {
  const db = await openDB();
  const tx = db.transaction("tiles", "readwrite");
  tx.objectStore("tiles").put({ id, blob, savedAt: Date.now() });
};

const getTile = async (id) => {
  const db = await openDB();
  return new Promise((resolve) => {
    const req = db.transaction("tiles").objectStore("tiles").get(id);
    req.onsuccess = () => resolve(req.result?.blob || null);
    req.onerror = () => resolve(null);
  });
};

function createCachedTileLayer(L, urlTemplate, options = {}) {
  const subs = typeof options.subdomains === 'string'
    ? options.subdomains.split('')
    : (Array.isArray(options.subdomains) ? options.subdomains : []);

  const CachedGridLayer = L.GridLayer.extend({
    createTile(coords, done) {
      const tile = document.createElement('img'); // HTMLElement
      tile.crossOrigin = '';
      tile.alt = '';

      const s = subs.length ? subs[(coords.x + coords.y + coords.z) % subs.length] : '';
      const r = L.Browser.retina ? '@2x' : '';
      const url = L.Util.template(urlTemplate, { x: coords.x, y: coords.y, z: coords.z, s, r });

      tile.onload = () => done && done(null, tile);
      tile.onerror = (err) => done && done(err, tile);

      const safeSetSrcFromBlob = (blob) => {
        const objUrl = URL.createObjectURL(blob);
        tile.src = objUrl;
        const revoke = () => URL.revokeObjectURL(objUrl);
        tile.addEventListener('load', revoke, { once: true });
        tile.addEventListener('error', revoke, { once: true });
      };

      const id = `${urlTemplate}|${coords.z}/${coords.x}/${coords.y}${r}`;

      (async () => {
        try {
          const cached = await getTile(id);
          if (cached) {
            safeSetSrcFromBlob(cached);
            return;
          }
        } catch { }

        try {
          const res = await fetch(url, { mode: 'cors', cache: 'default' });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const blob = await res.blob();
          safeSetSrcFromBlob(blob);
          saveTile(id, blob).catch(() => { });
        } catch {
          tile.src = url;
        }
      })();

      return tile;
    }
  });

  return new CachedGridLayer({ ...options, tileSize: options.tileSize || 256 });
}


// routing function
const setupRouting = (destinationLatLng) => {
  if (!userLocation.value) {
    alert("Could not get your location yet. Please wait a moment and try again.");
    locateControl.start(); // Try to get location again
    return;
  }

  // Clear any existing route from the map
  if (routingControl) {
    map.removeControl(routingControl);
    routingControl = null;
  }

  routingControl = L.Routing.control({
    waypoints: [
      userLocation.value,  // Use the cached location
      destinationLatLng   // The destination
    ],

    lineOptions: {
      styles: [
        { color: '#242c81', opacity: 0.8, weight: 6 },
        { color: 'white', opacity: 0.3, weight: 4, dashArray: '10, 10' }
      ]
    },
    // Use non-scaling circle markers instead of default icons
    createMarker: function (i, waypoint, n) {
      // The first marker (start) will be a different color
      const markerOptions = {
        radius: 6,
        fillColor: i === 0 ? '#3388ff' : '#8a2be2', // Blue for start, purple for end
        color: '#ffffff',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.9
      };
      return L.circleMarker(waypoint.latLng, markerOptions);
    },
    routeWhileDragging: false, // More performant
    geocoder: L.Control.Geocoder.nominatim(),
    show: false,
    collapsible: true,
  }).addTo(map);
};


// handle results from FilteringWidget 
const handleUpdateLocations = (locations) => {
  // searchResults.value = locations;

  if (resultsLayer) {
    resultsLayer.clearLayers();
  }
  // Also clear any existing route when updating locations
  if (routingControl) {
    map.removeControl(routingControl);
    routingControl = null;
  }

  if (!map || locations.length === 0) { searchResults.value = []; return };

  locations.forEach(feature => {
    const [lng, lat] = feature.geometry.coordinates;
    const latLng = L.latLng(lat, lng);
    const marker = L.marker(latLng, {
      pane: PANE_NAME
    });

    // Generate the base popup HTML from properties
    const infoHtml = propsToHTML(feature.properties, feature.layerId || 'result');

    // Create a container for the popup content
    const popupContainer = document.createElement('div');
    popupContainer.innerHTML = infoHtml;

    // Create the navigation button
    const navButton = document.createElement('button');
    navButton.innerHTML = 'Get Directions';
    navButton.style.cssText = 'width: 100%; padding: 10px; margin-top: 10px; background-color: #007bff; color: white; border: none; border-radius: 5px; cursor: pointer;';

    // Add a click listener to the button to trigger routing
    navButton.onclick = () => {
      setupRouting(latLng);
      map.closePopup(); // Close the popup after clicking the button

      resultsLayer.clearLayers();
    };

    popupContainer.appendChild(navButton);

    marker.bindPopup(popupContainer, {
      className: 'custom-popup',
      maxWidth: 480,
      minWidth: 200,
    });

    resultsLayer.addLayer(marker);

    // Ensure this marker is visually on top of others
    if (marker.bringToFront) {
      marker.bringToFront();
    }

    feature.marker = marker;
  });

  // If there's only one result, pan to it and open the popup
  if (locations.length === 1) {
    const singleLocation = locations[0];
    map.flyTo(singleLocation.marker.getLatLng(), 17);
    singleLocation.marker.openPopup();
  }

  searchResults.value = locations;
};


// handle location selected from sidebar
const handleLocationSelected = (location) => {
  if (!map || !location.marker) {
    console.error("Sidebar click failed: location has no marker.", location);
    return;
  }
  const marker = location.marker;

  if (routingControl) {
    map.removeControl(routingControl);
    routingControl = null;
  }

  resultsLayer.clearLayers();

  searchResults.value.forEach(loc => {
    if (loc.marker) {
      resultsLayer.addLayer(loc.marker);
    }
  });

  if (marker.bringToFront) {
    marker.bringToFront();
  }

  map.once('moveend', () => {
    marker.openPopup();
  });

  map.flyTo(marker.getLatLng(), 17);
};


// clear result function
const clearSearchResults = () => {
  searchResults.value = [];
  if (resultsLayer) {
    resultsLayer.clearLayers();
  }
  // Also clear the route when clearing results
  if (routingControl) {
    map.removeControl(routingControl);
    routingControl = null;
  }
  console.log("Search results cleared.");
};

// init map
const initializeMap = async (L, LocateControl) => {
  mapLoaded.value = true;
  await nextTick();

  const baseLayers = {
    "Carto Light": createCachedTileLayer(L, "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
      subdomains: "abcd",
      maxZoom: 20,
      attribution: "&copy; OSM © CARTO",
      zIndex: 200
    }),
    "OSM Streets": createCachedTileLayer(L, "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      subdomains: "abc",
      maxZoom: 22,
      attribution: "© OpenStreetMap contributors",
      zIndex: 200
    }),
  };


  const baseLayer = baseLayers["Carto Light"];
  map = L.map("map", {
    center: [43.073051, -89.401230],
    zoom: 15,
    layers: [baseLayer],
  });

  if (!map.getPane(PANE_NAME)) {
    map.createPane(PANE_NAME);
    map.getPane(PANE_NAME).style.zIndex = 650;
    map.getPane(PANE_NAME).style.pointerEvents = 'auto';
  }

  // Initialize a layer group to store search results and add it to the map
  resultsLayer = L.layerGroup().addTo(map);
  // Read TileJSON and get the list of layer IDs
  const tj = await fetch(TILEJSON_URL).then(r => r.json());
  const layerIds = (tj.vector_layers || []).map(l => l.id);

  // Generate overlays: each overlay only renders one source-layer
  const overlays = {};
  const interactionOverlays = {};
  const pointLayerSet = new Set(['Public_Boat_Access_Sites', 'Trout_Habitat_Project_Points']);

  layerIds.forEach(id => {
    const { visual, interaction } = makeOnlyLayer(L, layerIds, id, { isPoint: pointLayerSet.has(id) });
    overlays[id] = visual;
    if (interaction) interactionOverlays[id] = interaction;
  });

  // Add interaction layers to the map (used for event handling)
  Object.values(interactionOverlays).forEach(l => l.addTo(map));

  // Add visual layers to the layer control (but do not add them to the map by default)
  const controlOverlays = {};
  layerIds.forEach(id => {
    const name = id.replace(/_/g, ' ');
    controlOverlays[name] = overlays[id];
  });
  L.control.layers(baseLayers, controlOverlays, { collapsed: true }).addTo(map);

  // Event handling
  let globalLast = { layerId: null, fid: null, visual: null };

  function attachClickHandlerToGrid(id, interactionLayer, visualLayer) {
    const targetVisualLayer = visualLayer || overlays[id];

    try { interactionLayer.off && interactionLayer.off('click'); } catch (_) { }

    interactionLayer.on('click', (e) => {
      const props = e.layer?.properties || {};
      console.log(e.layer.properties)
      const fid = getFID(props, id);
      if (fid == null) return;

      // Clear the previous highlight
      if (globalLast.visual && globalLast.fid != null) {
        try { globalLast.visual.resetFeatureStyle(globalLast.fid); } catch (_) { }
      }

      // Ensure the visual layer is on the map so the highlight can be seen (compatible with different vectorgrid versions)
      try {
        if (!map.hasLayer(targetVisualLayer)) {
          targetVisualLayer.addTo(map);
        }
      } catch (_) { }

      // Highlight the currently clicked feature
      try {
        targetVisualLayer.setFeatureStyle(fid, CLICK_STYLE[id]);
      } catch (err) {
        console.error(`Failed to set feature style for fid: ${fid}`, err);
        // Fallback: try the interaction layer
        try { interactionLayer.setFeatureStyle && interactionLayer.setFeatureStyle(fid, CLICK_STYLE[id]); } catch (_) { }
      }

      // Update the global record
      globalLast = { layerId: id, fid, visual: targetVisualLayer };

      // Display a popup (using your existing propsToHTML)
      const latlng = extractLatLngFromEvent(e, map) || (e.originalEvent ? map.mouseEventToLatLng(e.originalEvent) : map.getCenter());
      const popupHtml = propsToHTML(props, id);

      L.popup({
        className: 'custom-popup',
        maxWidth: 480,
        minWidth: 200,
        keepInView: true,
        autoPanPadding: [12, 40]
      })
        .setLatLng(latlng)
        .setContent(popupHtml)
        .openOn(map);

      // Prevent event propagation (to avoid immediately resetting the highlight logic for blank map clicks)
      L.DomEvent.stopPropagation(e);
    });

    interactionLayer.on('mouseover', () => { map.getContainer().style.cursor = 'pointer'; });
    interactionLayer.on('mouseout', () => { map.getContainer().style.cursor = ''; });
  }

  // attach to interaction layers (points)
  Object.entries(interactionOverlays).forEach(([id, interactionVgrid]) => {
    attachClickHandlerToGrid(id, interactionVgrid);
  });

  // attach to non-point visual layers (lines/polygons that are interactive)
  Object.entries(overlays).forEach(([id, vgrid]) => {
    if (!pointLayerSet.has(id)) {
      attachClickHandlerToGrid(id, vgrid, vgrid);
    }
  });


  map.on('click', (e) => {
    if (globalLast.visual && globalLast.fid != null) {
      try { globalLast.visual.resetFeatureStyle(globalLast.fid); } catch (_) { }
      globalLast = { layerId: null, fid: null, visual: null, interaction: null };
    }
  });


  map.on('popupclose', (e) => {
    if (globalLast.visual && globalLast.fid != null) {
      try { globalLast.visual.resetFeatureStyle(globalLast.fid); } catch (_) { }
      // Reset the global tracker
      globalLast = { layerId: null, fid: null, visual: null };
    }
  });


  if (L.Control && L.Control.geocoder) {
    L.Control.geocoder({ defaultMarkGeocode: true }).addTo(map);
  }

  // locate control
  locateControl = new LocateControl({
    position: 'topright',
    flyTo: true,
    drawCircle: false,
    strings: { title: 'iam here' },
    watch: true,
    initialZoomLevel: 18,
    locateOptions: {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0,
      maxZoom: 20
    }
  }).addTo(map);



  locateControl.start();

  map.on('locationfound', (e) => {
    console.log('User location found and cached:', e.latlng);
    userLocation.value = e.latlng;
  });

  // Handle cases where location is not available
  map.on('locationerror', (e) => {
    console.error('Location error:', e.message);
  });

  // Ensure the size is correct
  requestAnimationFrame(() => map.invalidateSize());
  setTimeout(() => map.invalidateSize(), 0);
  setTimeout(() => map.invalidateSize(), 300);
  map.once('tileload', () => map.invalidateSize());
};

// Load map
const loadMap = async () => {
  try {
    const { L, LocateControl } = await loadMapResources();
    await initializeMap(L, LocateControl);
  } catch (error) {
    console.error('Map loaded failed:', error);
  }
};

onMounted(() => {
  observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && !mapLoaded.value) {
          loadMap();
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.6 }
  );

  if (mapContainer.value) {
    observer.observe(mapContainer.value);
  }
});

onUnmounted(() => {
  if (observer) observer.disconnect();
  if (map) map.remove();
  if (locateControl && typeof locateControl.stop === 'function') locateControl.stop();
});
</script>

<style scoped>
.main-container {
  position: relative;
  width: 100vw;
  height: 100vh;
}

.main-container:has(.results-sidebar:not(.is-collapsed)) .map-container {
  margin-left: 350px;
  width: calc(100% - 350px);
}

.map-container {
  position: relative;
  height: 100vh;
  width: 100%;
  transition: margin-left 0.3s ease;
  margin-left: 0;
}


.map-container.with-sidebar {
  margin-left: 350px;
  width: calc(100% - 350px);
}

.map {
  height: 100%;
  width: 100%;
  min-height: 400px;
}

.loading-placeholder {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  height: 100%;
  background-color: #f5f5f5;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 4px solid #f3f3f3;
  border-top: 4px solid #3498db;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 16px;
}

@keyframes spin {
  0% {
    transform: rotate(0deg);
  }

  100% {
    transform: rotate(360deg);
  }
}


:global(.leaflet-container) {
  height: 100%;
  width: 100%;
}

:global(.leaflet-tile) {
  pointer-events: none;
}

/* --- UPDATED POPUP STYLING --- */

:global(.leaflet-popup-content-wrapper) {
  width: auto;
  max-width: min(90vw, 400px);

  border-radius: 12px;
  padding: 0;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.15), 0 2px 6px rgba(0, 0, 0, 0.08);
  background: #ffffff;
  border: none;
  overflow: hidden;
}

:global(.leaflet-popup-content) {
  margin: 0;
  padding: 5px 0;
  font-family: 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  font-size: 12px;
  line-height: 1.5;
  color: #333;
  max-height: 280px;
  overflow: auto;
  white-space: normal;
}

/* Table Styling */
:global(.leaflet-popup-content .info-table) {
  width: 100%;
  border-collapse: collapse;
}

:global(.leaflet-popup-content .info-table th),
:global(.leaflet-popup-content .info-table td) {
  padding: 8px 18px;
  text-align: left;
  border-bottom: 1px solid #f0f0f0;
}

:global(.leaflet-popup-content .info-table tr:last-child th),
:global(.leaflet-popup-content .info-table tr:last-child td) {
  border-bottom: none;
}

/* Header column (the labels) */
:global(.leaflet-popup-content .info-table th) {
  font-weight: 600;
  color: #1a1a1a;
  white-space: nowrap;
  /* Keep no-wrap on large screens */
  vertical-align: top;
}

/* Value column */
:global(.leaflet-popup-content .info-table td) {
  color: #555;
  word-break: break-word;
}

/*  Media query for small screens --- */
@media (max-width: 480px) {

  /* On small screens, allow table headers to wrap */
  :global(.leaflet-popup-content .info-table th) {
    white-space: normal;
  }

  .main-container:has(.results-sidebar:not(.is-collapsed)) .map-container {
    margin-left: 280px;
    width: calc(100% - 280px);
  }
}


/* Popup Tip and Close Button (Kept from previous version) */
:global(.leaflet-popup-tip) {
  background: #ffffff;
  border: none;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.1);
}

:global(.leaflet-popup-close-button) {
  top: 8px;
  right: 8px;
  font-size: 24px;
  color: #666;
  text-align: center;
  line-height: 1;
  opacity: 0.7;
  transition: opacity 0.2s ease-in-out;
}

:global(.leaflet-popup-close-button:hover) {
  opacity: 1;
  color: #333;
}
</style>