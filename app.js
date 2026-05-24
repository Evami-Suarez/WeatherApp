/* ============================================================
   SkyPulse — Weather App Logic
   Uses Open-Meteo API (free, no API key required)
   & Open-Meteo Geocoding for city search
   ============================================================ */

const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast';

// ---- WMO Weather Code Mapping ----
const WMO_CODES = {
    0:  { desc: 'Clear sky',            icon: '☀️',  bg: 'clear' },
    1:  { desc: 'Mainly clear',         icon: '🌤️', bg: 'clear' },
    2:  { desc: 'Partly cloudy',        icon: '⛅',  bg: 'cloudy' },
    3:  { desc: 'Overcast',             icon: '☁️',  bg: 'cloudy' },
    45: { desc: 'Foggy',                icon: '🌫️', bg: 'cloudy' },
    48: { desc: 'Depositing rime fog',  icon: '🌫️', bg: 'cloudy' },
    51: { desc: 'Light drizzle',        icon: '🌦️', bg: 'rain' },
    53: { desc: 'Moderate drizzle',     icon: '🌦️', bg: 'rain' },
    55: { desc: 'Dense drizzle',        icon: '🌧️', bg: 'rain' },
    56: { desc: 'Light freezing drizzle', icon: '🌧️', bg: 'rain' },
    57: { desc: 'Dense freezing drizzle', icon: '🌧️', bg: 'rain' },
    61: { desc: 'Slight rain',          icon: '🌧️', bg: 'rain' },
    63: { desc: 'Moderate rain',        icon: '🌧️', bg: 'rain' },
    65: { desc: 'Heavy rain',           icon: '🌧️', bg: 'rain' },
    66: { desc: 'Light freezing rain',  icon: '🌧️', bg: 'rain' },
    67: { desc: 'Heavy freezing rain',  icon: '🌧️', bg: 'rain' },
    71: { desc: 'Slight snowfall',      icon: '🌨️', bg: 'snow' },
    73: { desc: 'Moderate snowfall',    icon: '🌨️', bg: 'snow' },
    75: { desc: 'Heavy snowfall',       icon: '❄️',  bg: 'snow' },
    77: { desc: 'Snow grains',          icon: '❄️',  bg: 'snow' },
    80: { desc: 'Slight rain showers',  icon: '🌦️', bg: 'rain' },
    81: { desc: 'Moderate rain showers',icon: '🌧️', bg: 'rain' },
    82: { desc: 'Violent rain showers', icon: '⛈️',  bg: 'storm' },
    85: { desc: 'Slight snow showers',  icon: '🌨️', bg: 'snow' },
    86: { desc: 'Heavy snow showers',   icon: '🌨️', bg: 'snow' },
    95: { desc: 'Thunderstorm',         icon: '⛈️',  bg: 'storm' },
    96: { desc: 'Thunderstorm with slight hail', icon: '⛈️', bg: 'storm' },
    99: { desc: 'Thunderstorm with heavy hail',  icon: '⛈️', bg: 'storm' },
};

function getWeatherInfo(code) {
    return WMO_CODES[code] || { desc: 'Unknown', icon: '🌡️', bg: 'clear' };
}

// ---- State ----
let state = {
    unit: 'celsius', // 'celsius' | 'fahrenheit'
    cityName: '',
    country: '',
    lat: null,
    lon: null,
};

// ---- DOM Refs ----
const $ = (sel) => document.querySelector(sel);

const refs = {
    cityInput: $('#city-input'),
    searchBtn: $('#search-btn'),
    locationBtn: $('#location-btn'),
    unitToggle: $('#unit-toggle'),
    loadingState: $('#loading-state'),
    errorState: $('#error-state'),
    errorMessage: $('#error-message'),
    errorRetry: $('#error-retry'),
    weatherContent: $('#weather-content'),
    cityName: $('#city-name'),
    currentDate: $('#current-date'),
    weatherDesc: $('#weather-desc'),
    weatherIcon: $('#weather-icon'),
    currentTemp: $('#current-temp'),
    currentUnit: $('#current-unit'),
    feelsLikeTemp: $('#feels-like-temp'),
    tempHigh: $('#temp-high'),
    tempLow: $('#temp-low'),
    humidityVal: $('#humidity-val'),
    humidityBar: $('#humidity-bar'),
    windVal: $('#wind-val'),
    pressureVal: $('#pressure-val'),
    visibilityVal: $('#visibility-val'),
    sunriseVal: $('#sunrise-val'),
    sunsetVal: $('#sunset-val'),
    hourlyScroll: $('#hourly-scroll'),
    forecastList: $('#forecast-list'),
    particlesContainer: $('#particles-container'),
};

// ---- Particles ----
function createParticles() {
    const count = window.innerWidth < 520 ? 15 : 30;
    for (let i = 0; i < count; i++) {
        const p = document.createElement('div');
        p.classList.add('particle');
        p.style.left = Math.random() * 100 + '%';
        p.style.animationDuration = (8 + Math.random() * 16) + 's';
        p.style.animationDelay = (Math.random() * 10) + 's';
        p.style.width = p.style.height = (2 + Math.random() * 3) + 'px';
        p.style.opacity = 0.15 + Math.random() * 0.25;
        refs.particlesContainer.appendChild(p);
    }
}

// ---- Helpers ----
function formatDateFull(dateStr) {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
    });
}

function formatHour(isoStr) {
    const date = new Date(isoStr);
    return date.toLocaleTimeString('en-US', {
        hour: 'numeric',
        hour12: true,
    });
}

function formatTime(isoStr) {
    const date = new Date(isoStr);
    return date.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
    });
}

function getDayName(dateStr) {
    const date = new Date(dateStr + 'T00:00:00');
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
    return date.toLocaleDateString('en-US', { weekday: 'short' });
}

function roundTemp(temp) {
    return Math.round(temp);
}

function unitSymbol() {
    return state.unit === 'celsius' ? '°C' : '°F';
}

function windUnitLabel() {
    return 'km/h';
}

// ---- UI State Management ----
function showLoading() {
    refs.loadingState.classList.remove('hidden');
    refs.errorState.classList.add('hidden');
    refs.weatherContent.classList.add('hidden');
}

function showError(message) {
    refs.loadingState.classList.add('hidden');
    refs.errorState.classList.remove('hidden');
    refs.weatherContent.classList.add('hidden');
    refs.errorMessage.textContent = message;
    refs.errorRetry.textContent = 'Try Again';
}

function showWeather() {
    refs.loadingState.classList.add('hidden');
    refs.errorState.classList.add('hidden');
    refs.weatherContent.classList.remove('hidden');
}

// ---- API Calls ----
async function geocodeCity(name) {
    const res = await fetch(`${GEO_URL}?name=${encodeURIComponent(name)}&count=1&language=en`);
    if (!res.ok) throw new Error('Unable to search for city. Please try again.');
    const data = await res.json();
    if (!data.results || data.results.length === 0) {
        throw new Error('City not found. Please check the spelling and try again.');
    }
    const r = data.results[0];
    return {
        name: r.name,
        country: r.country_code || r.country || '',
        lat: r.latitude,
        lon: r.longitude,
    };
}

async function fetchWeather(lat, lon) {
    const tempUnit = state.unit === 'celsius' ? 'celsius' : 'fahrenheit';
    const params = new URLSearchParams({
        latitude: lat,
        longitude: lon,
        current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,surface_pressure',
        hourly: 'temperature_2m,weather_code',
        daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset',
        temperature_unit: tempUnit,
        wind_speed_unit: 'kmh',
        timezone: 'auto',
        forecast_days: 7,
    });

    const res = await fetch(`${WEATHER_URL}?${params}`);
    if (!res.ok) throw new Error('Unable to fetch weather data. Please try again later.');
    return res.json();
}

// ---- Render Functions ----
function renderCurrentWeather(data) {
    const current = data.current;
    const daily = data.daily;
    const weatherInfo = getWeatherInfo(current.weather_code);

    refs.cityName.textContent = `${state.cityName}${state.country ? ', ' + state.country : ''}`;
    refs.currentDate.textContent = formatDateFull(current.time);
    refs.weatherDesc.textContent = weatherInfo.desc;

    // Use emoji as weather icon
    refs.weatherIcon.style.display = 'none';
    let emojiEl = document.getElementById('weather-emoji');
    if (!emojiEl) {
        emojiEl = document.createElement('span');
        emojiEl.id = 'weather-emoji';
        emojiEl.style.cssText = 'display: inline-block; font-size: 96px; line-height: 1; margin: 10px 20px; filter: drop-shadow(0 4px 20px rgba(251,191,36,0.25)); animation: iconBob 3s ease-in-out infinite;';
        refs.weatherIcon.parentElement.appendChild(emojiEl);

    }
    emojiEl.textContent = weatherInfo.icon;

    refs.currentTemp.textContent = roundTemp(current.temperature_2m);
    refs.currentUnit.textContent = unitSymbol();
    refs.feelsLikeTemp.textContent = `${roundTemp(current.apparent_temperature)}${unitSymbol()}`;
    refs.tempHigh.textContent = `${roundTemp(daily.temperature_2m_max[0])}°`;
    refs.tempLow.textContent = `${roundTemp(daily.temperature_2m_min[0])}°`;

    // Details
    refs.humidityVal.textContent = `${current.relative_humidity_2m}%`;
    refs.humidityBar.style.width = `${current.relative_humidity_2m}%`;

    refs.windVal.textContent = `${current.wind_speed_10m} ${windUnitLabel()}`;
    refs.pressureVal.textContent = `${Math.round(current.surface_pressure)} hPa`;
    refs.visibilityVal.textContent = '—'; // Open-Meteo doesn't provide visibility in free tier

    refs.sunriseVal.textContent = formatTime(daily.sunrise[0]);
    refs.sunsetVal.textContent = formatTime(daily.sunset[0]);
}

function renderHourlyForecast(data) {
    const hourly = data.hourly;
    const now = new Date();

    // Find current hour index
    let startIdx = 0;
    for (let i = 0; i < hourly.time.length; i++) {
        if (new Date(hourly.time[i]) >= now) {
            startIdx = i;
            break;
        }
    }

    const hours = [];
    for (let i = startIdx; i < Math.min(startIdx + 24, hourly.time.length); i++) {
        hours.push({
            time: hourly.time[i],
            temp: hourly.temperature_2m[i],
            code: hourly.weather_code[i],
        });
    }

    refs.hourlyScroll.innerHTML = hours.map((h, i) => {
        const info = getWeatherInfo(h.code);
        return `
            <div class="hourly-item ${i === 0 ? 'now' : ''}">
                <span class="hourly-time">${i === 0 ? 'Now' : formatHour(h.time)}</span>
                <span class="hourly-icon" style="font-size:28px;">${info.icon}</span>
                <span class="hourly-temp">${roundTemp(h.temp)}°</span>
            </div>
        `;
    }).join('');
}

function renderDailyForecast(data) {
    const daily = data.daily;
    const days = [];

    for (let i = 0; i < daily.time.length && i < 7; i++) {
        days.push({
            date: daily.time[i],
            code: daily.weather_code[i],
            max: daily.temperature_2m_max[i],
            min: daily.temperature_2m_min[i],
        });
    }

    // Find global min/max for temp bars
    let globalMin = Infinity;
    let globalMax = -Infinity;
    days.forEach(d => {
        if (d.min < globalMin) globalMin = d.min;
        if (d.max > globalMax) globalMax = d.max;
    });
    const range = globalMax - globalMin || 1;

    refs.forecastList.innerHTML = days.map(d => {
        const info = getWeatherInfo(d.code);
        const barLeft = ((d.min - globalMin) / range) * 100;
        const barWidth = ((d.max - d.min) / range) * 100;

        return `
            <div class="forecast-row">
                <div class="forecast-day-info">
                    <span class="forecast-day">${getDayName(d.date)}</span>
                    <span class="forecast-desc">${info.desc}</span>
                </div>
                <span class="forecast-icon" style="font-size:32px;">${info.icon}</span>
                <div class="forecast-temps">
                    <span class="forecast-temp-lo">${roundTemp(d.min)}°</span>
                    <div class="forecast-temp-bar-container">
                        <div class="forecast-temp-bar" style="left:${barLeft}%;width:${Math.max(barWidth, 8)}%"></div>
                    </div>
                    <span class="forecast-temp-hi">${roundTemp(d.max)}°</span>
                </div>
            </div>
        `;
    }).join('');
}

// ---- Main Fetch & Render ----
async function loadWeatherByCity(cityName) {
    showLoading();
    try {
        const geo = await geocodeCity(cityName);
        state.cityName = geo.name;
        state.country = geo.country;
        state.lat = geo.lat;
        state.lon = geo.lon;

        const weather = await fetchWeather(geo.lat, geo.lon);

        renderCurrentWeather(weather);
        renderHourlyForecast(weather);
        renderDailyForecast(weather);
        showWeather();

        localStorage.setItem('skypulse_last_city', geo.name);
    } catch (err) {
        showError(err.message);
    }
}

async function loadWeatherByCoords(lat, lon) {
    showLoading();
    try {
        // Reverse geocode to get city name
        const res = await fetch(`${GEO_URL}?name=&count=1&language=en`);
        // Open-Meteo doesn't have reverse geocoding, so use a backup approach
        state.lat = lat;
        state.lon = lon;

        // Try reverse geocoding with nominatim (free, no key)
        try {
            const nomRes = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=en`);
            if (nomRes.ok) {
                const nomData = await nomRes.json();
                state.cityName = nomData.address.city || nomData.address.town || nomData.address.village || nomData.address.municipality || 'Your Location';
                state.country = nomData.address.country_code?.toUpperCase() || '';
            }
        } catch {
            state.cityName = 'Your Location';
            state.country = '';
        }

        const weather = await fetchWeather(lat, lon);

        renderCurrentWeather(weather);
        renderHourlyForecast(weather);
        renderDailyForecast(weather);
        showWeather();

        if (state.cityName !== 'Your Location') {
            localStorage.setItem('skypulse_last_city', state.cityName);
        }
    } catch (err) {
        showError(err.message);
    }
}

// ---- Geolocation ----
function getUserLocation() {
    if (!navigator.geolocation) {
        showError('Geolocation is not supported by your browser. Please search for a city.');
        return;
    }
    showLoading();
    navigator.geolocation.getCurrentPosition(
        (pos) => {
            loadWeatherByCoords(pos.coords.latitude, pos.coords.longitude);
        },
        () => {
            // Fallback to a default city
            loadWeatherByCity('Manila');
        },
        { timeout: 10000 }
    );
}

// ---- Unit Toggle ----
function toggleUnit() {
    state.unit = state.unit === 'celsius' ? 'fahrenheit' : 'celsius';
    const unitC = refs.unitToggle.querySelector('.unit-c');
    const unitF = refs.unitToggle.querySelector('.unit-f');

    if (state.unit === 'celsius') {
        unitC.classList.add('active');
        unitF.classList.remove('active');
    } else {
        unitF.classList.add('active');
        unitC.classList.remove('active');
    }

    localStorage.setItem('skypulse_unit', state.unit);

    // Re-fetch with new unit
    if (state.lat && state.lon) {
        loadWeatherByCoords(state.lat, state.lon);
    } else if (state.cityName) {
        loadWeatherByCity(state.cityName);
    }
}

// ---- Event Listeners ----
function setupListeners() {
    // Search
    refs.searchBtn.addEventListener('click', () => {
        const city = refs.cityInput.value.trim();
        if (city) loadWeatherByCity(city);
    });

    refs.cityInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            const city = refs.cityInput.value.trim();
            if (city) loadWeatherByCity(city);
        }
    });

    // Location
    refs.locationBtn.addEventListener('click', getUserLocation);

    // Unit toggle
    refs.unitToggle.addEventListener('click', toggleUnit);

    // Error retry
    refs.errorRetry.addEventListener('click', () => {
        refs.cityInput.focus();
        if (state.cityName) {
            loadWeatherByCity(state.cityName);
        } else {
            getUserLocation();
        }
    });
}

// ---- Init ----
function init() {
    createParticles();
    setupListeners();

    // Restore unit preference
    const savedUnit = localStorage.getItem('skypulse_unit');
    if (savedUnit) {
        state.unit = savedUnit;
        const unitC = refs.unitToggle.querySelector('.unit-c');
        const unitF = refs.unitToggle.querySelector('.unit-f');
        if (state.unit === 'fahrenheit') {
            unitF.classList.add('active');
            unitC.classList.remove('active');
        }
    }

    // Load last city or use geolocation
    const lastCity = localStorage.getItem('skypulse_last_city');
    if (lastCity) {
        loadWeatherByCity(lastCity);
    } else {
        getUserLocation();
    }
}

document.addEventListener('DOMContentLoaded', init);
