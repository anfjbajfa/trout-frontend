// === Basic Parameters ===
const DATA_KEY = 'geo778updated_data';
const TILEJSON_URL = `http://localhost:8080/data/${DATA_KEY}.json`;
const PBF_URL = `http://localhost:8080/data/${DATA_KEY}/{z}/{x}/{y}.pbf`;

// Dedicated pane, ensuring it is above the base map
const PANE_NAME = 'pbfPane';

// Transparent style (everything else is invisible)
const INVIS = { opacity: 0, fillOpacity: 0, weight: 0 };

const COMMON_OPTS = {
  pane: PANE_NAME,
  interactive: true,
  maxNativeZoom: 16,
  getFeatureId: f => {
    // f.properties are feature properties; sometimes there is no layerName, so we use properties as a fallback
    return f?.properties?.OBJECTID ?? f?.properties?.WBIC ?? f?.properties?.FID ?? f?.id;
  }
};

// Prepare desired "visible styles" for different layers (modify as needed)
const VISIBLE_STYLE = {
  Classified_Trout_Stream_Lines: { color: '#2c7fb8', weight:1.3},
  DNR_Managed_Land_Parcels:      { color: '#f39c12', fill: true, fillOpacity: 0.35,weight:0.7 },
  Impaired_Lakes:                { color: '#7f8c8d', fill: true, fillOpacity: 0.5,weight:0.8 },
  Public_Boat_Access_Sites:      { radius: 4, color: '#2ecc71', fill: true, fillOpacity:1},
  Trout_Habitat_Project_Points:  { radius: 4, color: '#e74c3c', fill: true, fillOpacity: 1 }
};

// Returns { visual: L.VectorGrid, interaction: L.VectorGrid | null }
function makeOnlyLayer(L, layerIds, targetId, options = {}) {
  const visStyle = Object.assign({}, VISIBLE_STYLE[targetId] || { color: '#1976d2', weight: 1 });
  const isPoint = !!(options.isPoint);

  if (isPoint) {
    visStyle.radius = visStyle.radius ?? 4;
  }

  const buildStyles = (forIdStyle) => {
    const s = {};
    layerIds.forEach(id => { s[id] = INVIS; });
    s[targetId] = forIdStyle;
    return s;
  };

  // Visual layer (can be controlled by control.layers, not added to the map by default)
  const visual = L.vectorGrid.protobuf(PBF_URL, {
    ...COMMON_OPTS,
    interactive: !isPoint,
    vectorTileLayerStyles: buildStyles(visStyle)
  });

  // Interaction layer: uniformly uses transparent hit style (for click/hover) and always sets interactive: true
  const hitStyle = isPoint
    ? { radius: 16, fill: true, opacity: 0, fillOpacity: 0, weight: 0 }
    : { color: '#000', weight: 0, opacity: 0, fillOpacity: 0 };

  const interaction = L.vectorGrid.protobuf(PBF_URL, {
    ...COMMON_OPTS,
    interactive: true,
    vectorTileLayerStyles: buildStyles(hitStyle)
  });

  return { visual, interaction };
}

// Fields to display
const Field_PICK = {
  Classified_Trout_Stream_Lines: ['OFFICIAL_NAME', 'TROUT_CLASS_CODE','SHAPELEN','INFO_SOURCES'],
  DNR_Managed_Land_Parcels:      ['PROP_NAME_LABEL', 'EASE_USE_CODE','TRANS_TYPE_CODE', 'SUM_GIS_ACRES'],  // https://www.arcgis.com/home/item.html?id=438c9dbdf5374faeba3339253e0c231c
  Impaired_Lakes:                ['LOCAL_WATERBODY_NAME', 'WATER_TYPE', 'IMPAIRED_WATER_POLLUTANT','WATER_TYPE_SIZE_AMT'],
  Public_Boat_Access_Sites:      ['LMS_BOAT_LANDING_NAME', 'LANDING_TYPE_CODE', 'OWNERSHIP_MANAGER_NAME_TEXT','OWNERSHIP_MANAGER_PHONE_TEXT'],
  Trout_Habitat_Project_Points:  ['DISPLAYNAME', 'FISCALYEAR', 'PROJECTPURPOSE','TECHNIQUESSTRUCTURES']
}

function propsToHTML(props, layerId) {
  // This line correctly selects the keys to display based on your Field_PICK object
  const keysToShow = Field_PICK[layerId]?.filter(k => props?.[k] != null) || Object.keys(props || {});

  // If there's nothing to show, return a simple message
  if (keysToShow.length === 0) {
    return '<p>No information available.</p>';
  }

  // Start building the table with the correct class for styling
  let tableHTML = '<table class="info-table">';

  // Create a table row <tr> for each key-value pair
  tableHTML += keysToShow.map(key => {
    // Format the key for better readability
    const formattedKey = key
      .replace(/_/g, ' ')
      .replace(/\b\w/g, char => char.toUpperCase());

    const value = props[key];

    // Return the HTML for one table row
    return `
      <tr>
        <th>${formattedKey}</th>
        <td>${value}</td>
      </tr>
    `;
  }).join(''); // Join all the generated rows into a single string

  // Close the table tag
  tableHTML += '</table>';

  return tableHTML;
}

const CLICK_STYLE = {
  Classified_Trout_Stream_Lines: { color:'#e91e63', weight: 4 },
  DNR_Managed_Land_Parcels:      { color:'#e91e63', weight: 3, fillOpacity: 0.25 },
  Impaired_Lakes:                { color:'#e91e63', weight: 3, fillOpacity: 0.25 },
  Public_Boat_Access_Sites:      { color:'#e91e63', radius: 5,  fill: true, fillOpacity: 0.25 },
  Trout_Habitat_Project_Points:  { color:'#e91e63', radius: 5,  fill: true, fillOpacity: 0.25 }
};

const ID_FIELD = {
  Classified_Trout_Stream_Lines: 'OBJECTID',
  DNR_Managed_Land_Parcels:      'OBJECTID',
  Impaired_Lakes:                'OBJECTID',
  Public_Boat_Access_Sites:      'OBJECTID',
  Trout_Habitat_Project_Points:  'OBJECTID'
};


function getFID(props, layerId) {
  const k = ID_FIELD[layerId];
  return props?.[k] ?? props?.WBIC ?? props?.FID ?? props?.id ?? null;
}


function extractLatLngFromEvent(e) {
  if (e.latlng) {
    // Leaflet's built-in latlng
    return e.latlng;
  }
  if (e.layer && e.layer.getLatLng) {
    // If it's a point feature, get its coordinates directly
    return e.layer.getLatLng();
  }
  if (e.layer && e.layer.getBounds) {
    // If it's a polygon/line feature, get the center of its bounds
    return e.layer.getBounds().getCenter();
  }
  // If none of the above, return a default value
  return L.latLng(0, 0);
}


export {
    PBF_URL,
    TILEJSON_URL,
    PANE_NAME,
    CLICK_STYLE,
    getFID,
    makeOnlyLayer,
    propsToHTML,
    extractLatLngFromEvent
};