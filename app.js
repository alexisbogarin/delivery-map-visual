
let map;
let autocomplete;
let markers = [];
let clusterer;

// --- NUEVA LÓGICA DE GRUPOS Y COLORES ---
const CLUSTER_RADIUS_KM = 0.8; // Radio en KM para agrupar. Puedes ajustar este valor.
const COLOR_PALETTE = [
    '#EF4444', // Red
    '#3B82F6', // Blue
    '#22C55E', // Green
    '#F97316', // Orange
    '#8B5CF6', // Violet
    '#EAB308', // Yellow
    '#14B8A6', // Teal
    '#EC4899', // Pink
];

window.initMap = function () {
    const esperanzaCenter = { lat: -31.4451, lng: -60.9323 };
    map = new google.maps.Map(document.getElementById("map"), {
        center: esperanzaCenter,
        zoom: 14,
        mapTypeControl: false,
        streetViewControl: false,
    });
    clusterer = new markerClusterer.MarkerClusterer({ map, markers, gridSize: 80 });
    initAutocomplete();
}

function initAutocomplete() {
    const input = document.getElementById('addressInput');
    const esperanzaBounds = new google.maps.LatLngBounds(
        new google.maps.LatLng(-31.46, -60.95),
        new google.maps.LatLng(-31.42, -60.91)
    );
    const options = {
        bounds: esperanzaBounds,
        strictBounds: true,
        fields: ["geometry", "formatted_address"],
    };
    autocomplete = new google.maps.places.Autocomplete(input, options);
}

function addAddress() {
    const place = autocomplete.getPlace();
    if (!place || !place.geometry) {
        return alert("Por favor, escribe una dirección y selecciónala de la lista.");
    }
    if (markers.some(m => m.getTitle() === place.formatted_address)) {
        return alert("Esta dirección ya ha sido agregada.");
    }
    addMarker(place.geometry.location, place.formatted_address);
    document.getElementById('addressInput').value = '';
}

function addMarker(location, addressText) {
    const marker = new google.maps.Marker({
        position: location,
        title: addressText,
        // Propiedades personalizadas para el grupo
        groupId: null,
    });
    markers.push(marker);
    updateApp();
    map.panTo(location);
}

function removeMarker(index) {
    markers.splice(index, 1);
    updateApp();
}

function updateApp() {
    calculateClusters();
    updateMarkersOnMap();
    updateAddressList();
}

// --- ALGORITMO PARA CALCULAR GRUPOS LÓGICOS ---
function calculateClusters() {
    let groupIdCounter = 0;
    // Reiniciar grupos
    markers.forEach(m => m.groupId = null);

    for (let i = 0; i < markers.length; i++) {
        if (markers[i].groupId === null) {
            groupIdCounter++;
            markers[i].groupId = groupIdCounter;
            for (let j = i + 1; j < markers.length; j++) {
                if (markers[j].groupId === null) {
                    const distance = google.maps.geometry.spherical.computeDistanceBetween(
                        markers[i].getPosition(),
                        markers[j].getPosition()
                    );
                    if (distance / 1000 < CLUSTER_RADIUS_KM) {
                        markers[j].groupId = groupIdCounter;
                    }
                }
            }
        }
    }
}

// Función para crear un ícono de marcador SVG con color dinámico
function getPinIcon(color) {
    return {
        path: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z',
        fillColor: color,
        fillOpacity: 1,
        strokeWeight: 0,
        scale: 1.5,
        anchor: new google.maps.Point(12, 22),
    };
}

function updateMarkersOnMap() {
    // Asignar color a cada marcador según su grupo
    markers.forEach(marker => {
        const color = COLOR_PALETTE[(marker.groupId - 1) % COLOR_PALETTE.length];
        marker.setIcon(getPinIcon(color));
    });
    // Actualizar el clusterer visual del mapa
    clusterer.clearMarkers();
    clusterer.addMarkers(markers);
}

function updateAddressList() {
    const listContainer = document.getElementById('addressList');
    listContainer.innerHTML = '';

    if (markers.length === 0) {
        listContainer.innerHTML = '<p id="no-addresses" class="text-gray-500">Aún no hay pedidos.</p>';
        return;
    }

    const groups = {};
    markers.forEach(marker => {
        if (!groups[marker.groupId]) {
            groups[marker.groupId] = [];
        }
        groups[marker.groupId].push(marker);
    });

    Object.keys(groups).sort().forEach(groupId => {
        const groupMarkers = groups[groupId];
        const color = COLOR_PALETTE[(groupId - 1) % COLOR_PALETTE.length];

        const groupList = document.createElement('ul');
        groupList.className = 'space-y-2';

        groupMarkers.sort((a, b) => a.getTitle().localeCompare(b.getTitle())).forEach(marker => {
            const li = document.createElement('li');
            li.className = `p-2 rounded-md flex justify-between items-center border-l-4`;
            li.style.borderColor = color;
            li.textContent = marker.getTitle();

            const deleteButton = document.createElement('button');
            deleteButton.textContent = 'X';
            deleteButton.className = 'text-red-500 font-bold hover:text-red-700 ml-2';
            deleteButton.onclick = () => {
                const indexToRemove = markers.findIndex(m => m === marker);
                removeMarker(indexToRemove);
            };

            li.appendChild(deleteButton);
            groupList.appendChild(li);
        });
        listContainer.appendChild(groupList);
    });
}