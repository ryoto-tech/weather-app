const form = document.getElementById('search-form');
const input = document.getElementById('city-input');
const currentContent = document.getElementById('current-content');
const forecastGrid = document.getElementById('forecast-grid');

// Nominatimで都市名から緯度経度を取得
async function geocode(city) {
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', city);
  url.searchParams.set('format', 'json');
  url.searchParams.set('limit', '1');
  const res = await fetch(url.toString(), {
    headers: { 'Accept-Language': 'ja', 'User-Agent': 'sandbox-weather-app' },
  });
  if (!res.ok) throw new Error('位置情報の取得に失敗しました');
  const data = await res.json();
  if (!data.length) throw new Error('該当する都市が見つかりませんでした');
  return { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon), name: data[0].display_name };
}

// Open-Meteo APIから現在天気と予報を取得
async function fetchWeather(lat, lon, tz = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', lat);
  url.searchParams.set('longitude', lon);
  url.searchParams.set('current_weather', 'true');
  url.searchParams.set('hourly', 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m');
  url.searchParams.set('forecast_days', '2');
  url.searchParams.set('timezone', tz);

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error('天気情報の取得に失敗しました');
  return res.json();
}

function codeToEmoji(code) {
  // 簡易 WMO 天気コード対応
  if ([0].includes(code)) return '☀️'; // Clear
  if ([1, 2, 3].includes(code)) return '⛅';
  if ([45, 48].includes(code)) return '🌫️';
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return '🌧️';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return '❄️';
  if ([95, 96, 99].includes(code)) return '⛈️';
  return '☁️';
}

function formatHour(ts) {
  const d = new Date(ts);
  return `${d.getHours().toString().padStart(2, '0')}:00`;
}

function renderCurrent(cityName, data) {
  const c = data.current_weather;
  const emoji = codeToEmoji(c.weathercode);
  currentContent.classList.remove('muted');
  currentContent.innerHTML = `
    <div class="row" style="display:flex; align-items:center; gap:12px;">
      <div style="font-size:2rem">${emoji}</div>
      <div>
        <div style="font-size:1.25rem; font-weight:700;">${cityName}</div>
        <div>${c.temperature.toFixed(0)}°C  /  風 ${c.windspeed.toFixed(0)} m/s</div>
        <div class="badge">更新: ${new Date(c.time).toLocaleString('ja-JP')}</div>
      </div>
    </div>
  `;
}

function renderForecast(hourly) {
  forecastGrid.innerHTML = '';
  const rows = [];
  for (let i = 0; i < Math.min(24, hourly.time.length); i++) {
    rows.push({
      time: hourly.time[i],
      temp: hourly.temperature_2m[i],
      app: hourly.apparent_temperature[i],
      rh: hourly.relative_humidity_2m[i],
      rain: hourly.precipitation[i],
      wcode: hourly.weather_code[i],
      wind: hourly.wind_speed_10m[i],
    });
  }
  rows.forEach(r => {
    const div = document.createElement('div');
    div.className = 'tile';
    div.innerHTML = `
      <h3>${formatHour(r.time)} ${codeToEmoji(r.wcode)}</h3>
      <div class="row"><span>気温</span><strong>${r.temp.toFixed(1)}°C</strong></div>
      <div class="row"><span>体感</span><span>${r.app.toFixed(1)}°C</span></div>
      <div class="row"><span>湿度</span><span>${r.rh}%</span></div>
      <div class="row"><span>降水量</span><span>${r.rain.toFixed(1)} mm</span></div>
      <div class="row"><span>風速</span><span>${r.wind.toFixed(1)} m/s</span></div>
    `;
    forecastGrid.appendChild(div);
  });
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const city = input.value.trim();
  if (!city) return;
  try {
    currentContent.textContent = '検索中...';
    const { lat, lon, name } = await geocode(city);
    const data = await fetchWeather(lat, lon);

    renderCurrent(name.split(',')[0], data);
    renderForecast({
      time: data.hourly.time,
      temperature_2m: data.hourly.temperature_2m,
      apparent_temperature: data.hourly.apparent_temperature,
      relative_humidity_2m: data.hourly.relative_humidity_2m,
      precipitation: data.hourly.precipitation,
      weather_code: data.hourly.weather_code,
      wind_speed_10m: data.hourly.wind_speed_10m,
    });
  } catch (err) {
    currentContent.classList.remove('muted');
    currentContent.textContent = err.message || 'エラーが発生しました';
    forecastGrid.innerHTML = '';
  }
});

// デフォルト都市
(async () => {
  try {
    input.value = '東京';
    const { lat, lon, name } = await geocode('東京');
    const data = await fetchWeather(lat, lon);
    renderCurrent(name.split(',')[0], data);
    renderForecast({
      time: data.hourly.time,
      temperature_2m: data.hourly.temperature_2m,
      apparent_temperature: data.hourly.apparent_temperature,
      relative_humidity_2m: data.hourly.relative_humidity_2m,
      precipitation: data.hourly.precipitation,
      weather_code: data.hourly.weather_code,
      wind_speed_10m: data.hourly.wind_speed_10m,
    });
  } catch (e) {
    // ignore
  }
})();
