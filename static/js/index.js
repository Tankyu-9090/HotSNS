let DISPLAY_POSTS = [...MASTER_POSTS];
let map = null;
let currentLocation = null;
let currentLocationMarker = null;
let POSTS_PER_LOAD = 5;
let visibleCount = POSTS_PER_LOAD;
const MAJOR_CITIES = [
    { id: 'temp-sapporo', lat: 43.0642, lon: 141.3469 },
    { id: 'temp-sendai',  lat: 38.2688, lon: 140.8721 },
    { id: 'temp-nagoya',  lat: 35.1802, lon: 136.9066 },
    { id: 'temp-osaka',   lat: 34.6863, lon: 135.5200 },
    { id: 'temp-fukuoka', lat: 33.6064, lon: 130.4180 }
];
const NAME_PATTERNS = [
    { name: "名無しの熱中症対策員", id: "heat_guard" },
    { name: "お散歩中のねこ", id: "stray_cat" },
    { name: "通りすがりの市民", id: "citizen_x" },
    { name: "アイス食べたい人", id: "ice_cream_lover" },
    { name: "サウナ大好き", id: "sauna_vibe" },
    { name: "エアコンの奴隷", id: "aircon_user" },
    { name: "気象マニア", id: "weather_otaku" },
    { name: "旅先からの報告", id: "traveler" }
];

function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);
}

function applyFiltersAndSort() {
    const targetPref = document.getElementById('filterPrefSelect').value;
    const targetHeat = document.getElementById('filterHeatSelect').value;
    const sortBy = document.getElementById('sortSelect').value;
    DISPLAY_POSTS = MASTER_POSTS.filter(post => {
        const matchPref = (targetPref === 'all' || post.location.startsWith(targetPref));
        const matchHeat = (targetHeat === 'all' || post.heat === targetHeat);
        return matchPref && matchHeat;
    });
    if (sortBy === 'time-desc') {
        DISPLAY_POSTS.sort((a, b) => b.id - a.id);
    } else if (sortBy === 'time-asc') {
        DISPLAY_POSTS.sort((a, b) => a.id - b.id);
    } else if (sortBy === 'pref-asc') {
        DISPLAY_POSTS.sort((a, b) => a.location.localeCompare(b.location, 'ja'));
    } else if (sortBy === 'pref-desc') {
        DISPLAY_POSTS.sort((a, b) => b.location.localeCompare(a.location, 'ja'));
    }
    visibleCount = POSTS_PER_LOAD;
    renderTimeline();
}

function renderTimeline() {
    const container = document.getElementById('postsContainer');
    container.innerHTML = "";
    const pagePosts = DISPLAY_POSTS.slice(0, visibleCount);
    if (pagePosts.length === 0) {
        container.innerHTML = "<p style='text-align:center; color:var(--text-sub); font-size:14px; padding:20px;'>該当する投稿がありません</p>";
        document.getElementById('loadMoreBtn').style.display = "none";
        return;
    }
    pagePosts.forEach(post => {
        const idNum = Number(post.id) || 0;
        const patternIndex = idNum % NAME_PATTERNS.length;
        const chosen = NAME_PATTERNS[patternIndex];
        const shortId = idNum % 10000;
        const deleteForm = IS_ADMIN || post.owner_id === CURRENT_USER_ID
            ? `<form class="delete-form" method="POST" action="/delete/${idNum}">
                <button type="submit" class="delete-btn" aria-label="投稿を削除" title="投稿を削除" onclick="return confirm('この投稿を削除しますか？')">×</button>
            </form>`
            : '';
        const displayName = post.display_name || chosen.name;
        const postHtml = `
            <div class="sns-post" data-post-id="${idNum}">
                <div class="sns-avatar"></div>
                <div class="sns-content">
                    <div class="sns-header">
                        <span class="user-name">${escapeHtml(displayName)}</span>
                        <span class="user-id">@${chosen.id}_${shortId}</span>
                        <span class="post-time">${escapeHtml(post.time)}</span>
                    </div>
                    <div class="sns-body">今の体感は <span class="heat-badge">${escapeHtml(post.heat)}</span> です。</div>
                    <div><span class="location-tag">📍 ${escapeHtml(post.location)}</span></div>
                </div>
                ${deleteForm}
            </div>
        `;
        container.insertAdjacentHTML('beforeend', postHtml);
    });
    const loadMoreBtn = document.getElementById('loadMoreBtn');
    if (visibleCount >= DISPLAY_POSTS.length) {
        loadMoreBtn.style.display = "none";
    } else {
        loadMoreBtn.style.display = "inline-block";
    }
}

function loadMorePosts() {
    visibleCount += POSTS_PER_LOAD;
    renderTimeline();
}

function updatePageSize(size) {
    POSTS_PER_LOAD = parseInt(size, 10);
    visibleCount = POSTS_PER_LOAD;
    renderTimeline();
}

function toggleDarkMode(isDark) {
    if (isDark) {
        document.documentElement.style.setProperty('--bg-color', '#0f172a');
        document.documentElement.style.setProperty('--card-bg', '#1e293b');
        document.documentElement.style.setProperty('--text-main', '#f8fafc');
        document.documentElement.style.setProperty('--text-sub', '#cbd5e1');
        document.documentElement.style.setProperty('--border-color', '#334155');
        document.documentElement.style.setProperty('--surface-soft', '#121d2a');
        document.documentElement.style.setProperty('--surface-alt', '#162334');
        document.documentElement.style.setProperty('--surface-strong', '#1d2a39');
    } else {
        document.documentElement.style.setProperty('--bg-color', '#f2f5f1');
        document.documentElement.style.setProperty('--card-bg', '#ffffff');
        document.documentElement.style.setProperty('--text-main', '#1d2e28');
        document.documentElement.style.setProperty('--text-sub', '#6c7b74');
        document.documentElement.style.setProperty('--border-color', '#dce5de');
        document.documentElement.style.setProperty('--surface-soft', '#f1f6f1');
        document.documentElement.style.setProperty('--surface-alt', '#f4f7f3');
        document.documentElement.style.setProperty('--surface-strong', '#edf5ef');
    }
}

const HEAT_MARKER_STYLES = {
    "🧊 涼しい": { color: "#1687d9", label: "涼" },
    "😊 普通": { color: "#23945a", label: "普" },
    "😓 少し暑い": { color: "#d6a000", label: "暑" },
    "🥵 かなり暑い": { color: "#e56b18", label: "強" },
    "👿 危険な暑さ": { color: "#d93645", label: "危" }
};
const UNKNOWN_HEAT_MARKER_STYLE = { color: "#64748b", label: "?" };

function getHeatMarkerStyle(heatText) {
    return Object.prototype.hasOwnProperty.call(HEAT_MARKER_STYLES, heatText)
        ? HEAT_MARKER_STYLES[heatText]
        : UNKNOWN_HEAT_MARKER_STYLE;
}

function createPostPopup(post) {
    const popup = document.createElement('div');
    const rows = [
        ["場所", post.location],
        ["暑さ", post.heat],
        ["日時", post.time]
    ];
    rows.forEach(([label, value]) => {
        const row = document.createElement('div');
        const heading = document.createElement('strong');
        heading.textContent = `${label}：`;
        row.append(heading, document.createTextNode(value == null ? "" : String(value)));
        popup.appendChild(row);
    });
    return popup;
}

function setMapStatus(message) {
    const status = document.getElementById('mapStatus');
    status.textContent = message;
    status.hidden = !message;
}

function showCurrentLocationOnMap(position) {
    if (!map) return;
    if (currentLocationMarker) {
        map.removeLayer(currentLocationMarker);
    }
    currentLocationMarker = L.circleMarker(
        [position.latitude, position.longitude],
        {
            radius: 9,
            color: "#ffffff",
            weight: 3,
            fillColor: "#1677e8",
            fillOpacity: 1
        }
    ).bindPopup("現在地（投稿地点）").addTo(map);
    map.setView([position.latitude, position.longitude], 15, { animate: true });
}

function clearCurrentLocationOnMap() {
    if (map && currentLocationMarker) {
        map.removeLayer(currentLocationMarker);
    }
    currentLocationMarker = null;
}

function initMap() {
    if (map !== null) {
        map.invalidateSize();
        return;
    }

    if (!window.L) {
        setMapStatus('地図ライブラリを読み込めません。通信状況を確認して再読み込みしてください。');
        return;
    }

    try {
        setMapStatus('地図を読み込み中…');
        map = L.map('map', {
            zoomControl: true,
            zoomDelta: 0.5,
            zoomSnap: 0.5,
            wheelPxPerZoomLevel: 120
        }).setView([36.2048, 138.2529], 5);
        const tileLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
        }).addTo(map);
        const tileTimeout = window.setTimeout(() => {
            setMapStatus('地図タイルを読み込めません。通信状況をご確認ください。');
        }, 10000);
        tileLayer.once('tileload', () => {
            window.clearTimeout(tileTimeout);
            setMapStatus('');
        });

        const markers = typeof L.markerClusterGroup === 'function'
            ? L.markerClusterGroup({
                maxClusterRadius: zoom => zoom <= 5 ? 80 : zoom <= 8 ? 64 : 48,
                zoomToBoundsOnClick: true,
                spiderfyOnMaxZoom: true,
                spiderfyDistanceMultiplier: 1.4,
                showCoverageOnHover: false,
                chunkedLoading: true,
                iconCreateFunction: cluster => {
                    const childMarkers = cluster.getAllChildMarkers();
                    const counts = new Map();
                    childMarkers.forEach(marker => {
                        const color = marker.options.heatColor;
                        counts.set(color, (counts.get(color) || 0) + 1);
                    });
                    const dominantColor = [...counts.entries()]
                        .sort((a, b) => b[1] - a[1])[0][0];
                    const childCount = cluster.getChildCount();
                    const clusterSize = childCount >= 10000 ? 46 : childCount >= 1000 ? 40 : 36;
                    return L.divIcon({
                        className: 'heat-map-cluster',
                        html: `<span class="heat-map-cluster__inner" style="--cluster-color:${dominantColor};--cluster-size:${clusterSize}px">${childCount}</span>`,
                        iconSize: [clusterSize, clusterSize]
                    });
                }
            })
            : L.featureGroup();
        const postBounds = [];
        MASTER_POSTS.forEach(post => {
            const lat = Number(post.lat);
            const lon = Number(post.lon);
            if (post.lat != null && post.lon != null &&
                    Number.isFinite(lat) && Number.isFinite(lon)) {
                const heatStyle = getHeatMarkerStyle(post.heat);
                const marker = L.marker([lat, lon], {
                    heatColor: heatStyle.color,
                    icon: L.divIcon({
                        className: 'heat-map-marker',
                        html: `<span class="heat-map-marker__inner" style="--marker-color:${heatStyle.color}">${heatStyle.label}</span>`,
                        iconSize: [28, 28],
                        iconAnchor: [14, 14]
                    })
                }).bindPopup(createPostPopup(post));
                markers.addLayer(marker);
                postBounds.push([lat, lon]);
            }
        });
        map.addLayer(markers);
        if (postBounds.length) {
            map.fitBounds(postBounds, {
                padding: [32, 32],
                maxZoom: 7,
                animate: false
            });
        }
        if (currentLocation) {
            showCurrentLocationOnMap(currentLocation);
        }
    } catch (error) {
        console.error('Leaflet map initialization failed:', error);
        setMapStatus('地図を初期化できませんでした。ページを再読み込みしてください。');
    }
}

function openTab(tabName, elm) {
    document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
    document.querySelectorAll(".tab-button").forEach(button => {
        button.classList.toggle("active", button.dataset.tabTarget === tabName);
    });
    document.getElementById(tabName).classList.add("active");
    if (elm && !elm.dataset.tabTarget) {
        elm.classList.add("active");
    }
    if (tabName === 'map-tab') {
        window.setTimeout(initMap, 200);
    }
}

function openComposer(elm) {
    openTab('post-tab', elm);
    document.getElementById('composerCard').scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
    document.getElementById('addressDetail').focus({ preventScroll: true });
}

async function fetchMainWeather(lat, lon, locationName = "現在地周辺") {
    try {
        const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`);
        const data = await response.json();
        const temp = data.current_weather.temperature;
        document.getElementById('current-temp').innerHTML = `${temp}<span class="temp-unit">°C</span>`;
        document.getElementById('weather-location').innerText = locationName;
    } catch (e) {
        document.getElementById('current-temp').innerHTML = `--<span class="temp-unit">°C</span>`;
    }
}

function fetchMajorCitiesWeather() {
    MAJOR_CITIES.forEach(async (city) => {
        try {
            const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current_weather=true`);
            const data = await response.json();
            document.getElementById(city.id).innerText = `${data.current_weather.temperature}°C`;
        } catch (e) {
            document.getElementById(city.id).innerText = `--°C`;
        }
    });
}

window.addEventListener('load', () => {
    fetchMainWeather(35.6895, 139.6917, "東京都心（デフォルト）");
    fetchMajorCitiesWeather();
    applyFiltersAndSort();
});

function setLocationStatus(message, state = '') {
    const status = document.getElementById('locationStatus');
    status.textContent = message;
    status.classList.toggle('is-success', state === 'success');
    status.classList.toggle('is-error', state === 'error');
}

function updateLocationMode() {
    const mode = document.querySelector('input[name="location_mode_choice"]:checked').value;
    const useCurrentLocation = mode === 'current';
    document.getElementById('locationMode').value = mode;
    document.getElementById('getCurrentLocationButton').hidden = !useCurrentLocation;
    const manualFields = document.getElementById('manualLocationFields');
    manualFields.style.display = useCurrentLocation ? 'none' : 'flex';
    ['prefectureSelect', 'citySelect'].forEach(id => {
        const field = document.getElementById(id);
        field.required = !useCurrentLocation;
        field.disabled = useCurrentLocation;
    });
    if (!useCurrentLocation) {
        currentLocation = null;
        document.getElementById('latitudeInput').value = '';
        document.getElementById('longitudeInput').value = '';
        clearCurrentLocationOnMap();
    }
}

function handleLocationError() {
    currentLocation = null;
    document.getElementById('latitudeInput').value = '';
    document.getElementById('longitudeInput').value = '';
    clearCurrentLocationOnMap();
    document.querySelector('input[name="location_mode_choice"][value="manual"]').checked = true;
    updateLocationMode();
    setLocationStatus(
        '位置情報を取得できませんでした。都道府県・市町村から指定してください。',
        'error'
    );
}

function fetchCurrentLocation() {
    document.querySelector('input[name="location_mode_choice"][value="current"]').checked = true;
    updateLocationMode();
    currentLocation = null;
    document.getElementById('latitudeInput').value = '';
    document.getElementById('longitudeInput').value = '';
    clearCurrentLocationOnMap();
    if (!navigator.geolocation) {
        handleLocationError();
        return;
    }

    setLocationStatus('位置情報を取得しています…');
    navigator.geolocation.getCurrentPosition(
        position => {
            if (document.querySelector('input[name="location_mode_choice"]:checked').value !== 'current') {
                return;
            }
            const { latitude, longitude, accuracy } = position.coords;
            currentLocation = { latitude, longitude, accuracy };
            document.getElementById('locationMode').value = 'current';
            document.getElementById('latitudeInput').value = latitude;
            document.getElementById('longitudeInput').value = longitude;
            fetchMainWeather(latitude, longitude, "現在地周辺");
            const roundedAccuracy = Number.isFinite(accuracy)
                ? Math.round(accuracy)
                : null;
            setLocationStatus(
                roundedAccuracy === null
                    ? '✓ 現在地を取得しました'
                    : `✓ 現在地を取得しました（精度：約${roundedAccuracy}m）`,
                'success'
            );
            showCurrentLocationOnMap(currentLocation);
        },
        () => {
            if (document.querySelector('input[name="location_mode_choice"]:checked').value === 'current') {
                handleLocationError();
            }
        },
        {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
        }
    );
}

function populateCities() {
    const pref = document.getElementById('prefectureSelect').value;
    const citySelect = document.getElementById('citySelect');
    citySelect.innerHTML = '<option value="">市町村を選択</option>';
    if (pref && PREFECTURE_CITY_DATA[pref]) {
        PREFECTURE_CITY_DATA[pref].forEach(c => {
            const opt = document.createElement('option');
            opt.value = opt.textContent = c;
            citySelect.appendChild(opt);
        });
    }
}

document.querySelectorAll('input[name="location_mode_choice"]').forEach(radio => {
    radio.addEventListener('change', () => {
        updateLocationMode();
        if (radio.value === 'current' && !currentLocation) {
            setLocationStatus('現在地を使うには「現在地を取得」を押してください。');
        } else if (radio.value === 'manual') {
            setLocationStatus('都道府県・市町村から投稿します。');
        }
    });
});
document.querySelector('#post-tab form').addEventListener('submit', event => {
    const mode = document.getElementById('locationMode').value;
    if (mode === 'current' &&
            (!currentLocation ||
             !document.getElementById('latitudeInput').value ||
             !document.getElementById('longitudeInput').value)) {
        event.preventDefault();
        setLocationStatus('先に現在地を取得してください。', 'error');
    }
});
updateLocationMode();
