// State
let currentUnit = 'C';
let lastWeatherPayload = null;

// DOM Elements
const searchForm = document.getElementById('searchForm');
const cityInput = document.getElementById('cityInput');
const geoBtn = document.getElementById('geoBtn');
const quickCities = document.getElementById('quickCities');
const alertBanner = document.getElementById('alertBanner');
const loaderBox = document.getElementById('loaderBox');
const weatherContent = document.getElementById('weatherContent');
const unitBtns = document.querySelectorAll('.unit-btn');

// WMO Weather Code Mapper
function decodeWeatherCode(code) {
  const codes = {
    0: { label: 'Clear Sky', icon: '☀️' },
    1: { label: 'Mainly Clear', icon: '🌤️' },
    2: { label: 'Partly Cloudy', icon: '⛅' },
    3: { label: 'Overcast', icon: '☁️' },
    45: { label: 'Foggy', icon: '🌫️' },
    48: { label: 'Depositing Rime Fog', icon: '🌫️' },
    51: { label: 'Light Drizzle', icon: '🌦️' },
    53: { label: 'Moderate Drizzle', icon: '🌦️' },
    55: { label: 'Dense Drizzle', icon: '🌧️' },
    61: { label: 'Slight Rain', icon: '🌧️' },
    63: { label: 'Moderate Rain', icon: '🌧️' },
    65: { label: 'Heavy Rain', icon: '⛈️' },
    71: { label: 'Light Snow', icon: '🌨️' },
    73: { label: 'Moderate Snow', icon: '❄️' },
    75: { label: 'Heavy Snow', icon: '❄️' },
    80: { label: 'Rain Showers', icon: '🌦️' },
    95: { label: 'Thunderstorm', icon: '⛈️' }
  };
  return codes[code] || { label: 'Variable Conditions', icon: '🌡️' };
}

// Convert Celsius to active unit
function formatTemp(celsius) {
  if (currentUnit === 'F') {
    return `${Math.round((celsius * 9) / 5 + 32)}°F`;
  }
  return `${Math.round(celsius)}°C`;
}

// Wind direction degrees to compass
function degToCompass(deg) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

// UI State Helpers
function showError(message) {
  alertBanner.textContent = `⚠️ ${message}`;
  alertBanner.classList.remove('hidden');
}

function clearError() {
  alertBanner.classList.add('hidden');
}

function setLoading(isLoading) {
  if (isLoading) {
    loaderBox.classList.remove('hidden');
    weatherContent.classList.add('hidden');
  } else {
    loaderBox.classList.add('hidden');
    weatherContent.classList.remove('hidden');
  }
}

// Step 1: Resolve City Name -> Coordinates via Open-Meteo Geocoding API
async function fetchCityCoordinates(city) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    city
  )}&count=1&language=en&format=json`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Unable to reach geocoding service. Please try again.');
  }

  const data = await response.json();
  if (!data.results || data.results.length === 0) {
    throw new Error(`No matching location found for "${city}". Check spelling and try again.`);
  }

  const place = data.results[0];
  return {
    name: place.name,
    country: place.country || '',
    latitude: place.latitude,
    longitude: place.longitude
  };
}

// Step 2: Fetch Weather Forecast JSON via Open-Meteo Forecast API
async function fetchWeatherByCoords(lat, lon, displayLabel) {
  clearError();
  setLoading(true);

  try {
    const forecastUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,uv_index_max` +
      `&timezone=auto&forecast_days=5`;

    const response = await fetch(forecastUrl);
    if (!response.ok) {
      throw new Error(`Weather API responded with status ${response.status}`);
    }

    const weatherData = await response.json();
    lastWeatherPayload = {
      label: displayLabel,
      lat,
      lon,
      data: weatherData
    };

    renderDashboard();
    setLoading(false);
  } catch (error) {
    setLoading(false);
    showError(error.message || 'Network error while fetching weather data.');
  }
}

// Render All UI Cards Dynamically
function renderDashboard() {
  if (!lastWeatherPayload) return;

  const { label, lat, lon, data } = lastWeatherPayload;
  const current = data.current;
  const daily = data.daily;
  const condition = decodeWeatherCode(current.weather_code);

  // Current Hero Details
  document.getElementById('cityName').textContent = label;
  document.getElementById('localTime').textContent = `Timezone: ${data.timezone} • Live telemetry`;
  document.getElementById('weatherIcon').textContent = condition.icon;
  document.getElementById('currentTemp').textContent = formatTemp(current.temperature_2m);
  document.getElementById('weatherDesc').textContent = condition.label;
  document.getElementById('feelsLike').textContent = `Feels like ${formatTemp(
    current.apparent_temperature
  )}`;

  document.getElementById('tempHigh').textContent = `H: ${formatTemp(daily.temperature_2m_max[0])}`;
  document.getElementById('tempLow').textContent = `L: ${formatTemp(daily.temperature_2m_min[0])}`;
  document.getElementById('coordsLabel').textContent = `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`;

  // Atmospheric Metrics
  const humidity = current.relative_humidity_2m;
  document.getElementById('humidityVal').textContent = `${humidity}%`;
  document.getElementById('humidityNote').textContent =
    humidity > 70 ? 'High humidity' : humidity < 30 ? 'Dry air' : 'Comfortable';

  document.getElementById('windVal').textContent = `${Math.round(current.wind_speed_10m)} km/h`;
  document.getElementById('windDir').textContent = `${degToCompass(
    current.wind_direction_10m
  )} Direction`;

  document.getElementById('pressureVal').textContent = `${Math.round(
    current.surface_pressure
  )} hPa`;

  const uv = daily.uv_index_max[0];
  document.getElementById('uvVal').textContent = uv.toFixed(1);
  document.getElementById('uvNote').textContent =
    uv >= 8 ? 'Very High' : uv >= 6 ? 'High' : uv >= 3 ? 'Moderate' : 'Low';

  // 5-Day Forecast Cards
  const forecastList = document.getElementById('forecastList');
  forecastList.innerHTML = '';

  daily.time.forEach((dateStr, idx) => {
    const dateObj = new Date(dateStr + 'T00:00:00');
    const dayName =
      idx === 0
        ? 'Today'
        : dateObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

    const dayInfo = decodeWeatherCode(daily.weather_code[idx]);

    const item = document.createElement('div');
    item.className = 'forecast-item';
    item.innerHTML = `
      <div class="forecast-day">${dayName}</div>
      <div class="forecast-icon">${dayInfo.icon}</div>
      <div class="forecast-desc">${dayInfo.label}</div>
      <div class="forecast-temps">
        ${formatTemp(daily.temperature_2m_max[idx])}
        <span>${formatTemp(daily.temperature_2m_min[idx])}</span>
      </div>
    `;
    forecastList.appendChild(item);
  });
}

// Search Handler with Input Validation
async function handleCitySearch(rawCity) {
  const city = rawCity.trim();
  if (!city) {
    showError('Please enter a valid city name before searching.');
    cityInput.focus();
    return;
  }
  if (city.length < 2) {
    showError('City name must be at least 2 characters long.');
    return;
  }

  clearError();
  setLoading(true);

  try {
    const location = await fetchCityCoordinates(city);
    const label = location.country
      ? `${location.name}, ${location.country}`
      : location.name;
    await fetchWeatherByCoords(location.latitude, location.longitude, label);
  } catch (error) {
    setLoading(false);
    showError(error.message);
  }
}

// Form Submit Event
searchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  handleCitySearch(cityInput.value);
});

// Quick City Chips Event
quickCities.addEventListener('click', (e) => {
  if (!e.target.classList.contains('city-chip')) return;
  const city = e.target.dataset.city;
  cityInput.value = city;
  handleCitySearch(city);
});

// Geolocation Button
geoBtn.addEventListener('click', () => {
  if (!navigator.geolocation) {
    showError('Geolocation is not supported by your browser.');
    return;
  }

  clearError();
  setLoading(true);

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      fetchWeatherByCoords(latitude, longitude, 'Your Current Location');
    },
    () => {
      setLoading(false);
      showError('Location permission denied. Search any city manually above.');
    }
  );
});

// °C / °F Unit Switcher
unitBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    unitBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    currentUnit = btn.dataset.unit;
    renderDashboard();
  });
});

// Load Default City on Startup
handleCitySearch('Kanpur');