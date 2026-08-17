const form = document.getElementById('predictForm');
const submitBtn = document.getElementById('submitBtn');
const errorMsg = document.getElementById('errorMsg');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const gaugeFill = document.getElementById('gaugeFill');
const gaugeState = document.getElementById('gaugeState');
const figureNum = document.getElementById('figureNum');
const figureUnit = document.getElementById('figureUnit');
const resultDetail = document.getElementById('resultDetail');
 
// Set this to your deployed backend URL before publishing.
const API_URL = 'http://localhost:8000/predict';
 
// Gauge is a visual reference only — scaled against a 60-minute ceiling for readability.
const GAUGE_MAX_MINUTES = 60;
 
const iconWarn = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
const iconOk = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>';
 
function setGauge(percent) {
  const p = Math.max(0, Math.min(100, percent));
  gaugeFill.setAttribute('stroke-dasharray', p + ' 100');
}
 
// ---- Distance <-> coordinates sync ----
const rLat = document.getElementById('restaurant_latitude');
const rLon = document.getElementById('restaurant_longitude');
const dLat = document.getElementById('delivery_location_latitude');
const dLon = document.getElementById('delivery_location_longitude');
const distanceInput = document.getElementById('distance_km');
const distanceHint = document.getElementById('distanceHint');
const coordFields = [rLat, rLon, dLat, dLon];
 
let autoUpdating = false;
 
function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLatRad = toRad(lat2 - lat1);
  const dLonRad = toRad(lon2 - lon1);
  const a =
    Math.sin(dLatRad / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLonRad / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
 
function recalcDistanceFromCoords() {
  const vals = coordFields.map((f) => parseFloat(f.value));
  if (vals.some((v) => isNaN(v))) return;
 
  const [lat1, lon1, lat2, lon2] = vals;
  const km = haversineKm(lat1, lon1, lat2, lon2);
 
  autoUpdating = true;
  distanceInput.value = km.toFixed(2);
  autoUpdating = false;
 
  distanceHint.textContent = 'Auto-calculated from coordinates';
  distanceHint.classList.remove('manual');
  coordFields.forEach((f) => f.classList.remove('mismatch'));
}
 
coordFields.forEach((f) => f.addEventListener('input', recalcDistanceFromCoords));
 
distanceInput.addEventListener('input', () => {
  if (autoUpdating) return;
  coordFields.forEach((f) => f.classList.add('mismatch'));
  distanceHint.textContent = 'Manually entered — may not match the coordinates below';
  distanceHint.classList.add('manual');
});
 
recalcDistanceFromCoords();
 
// ---- Submit ----
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorMsg.textContent = '';
  gaugeState.textContent = 'Reading the route…';
 
  const payload = {
    distance_km: parseFloat(document.getElementById('distance_km').value),
    delivery_person_age: parseInt(document.getElementById('delivery_person_age').value),
    delivery_person_ratings: parseFloat(document.getElementById('delivery_person_ratings').value),
    restaurant_latitude: parseFloat(document.getElementById('restaurant_latitude').value),
    restaurant_longitude: parseFloat(document.getElementById('restaurant_longitude').value),
    delivery_location_latitude: parseFloat(document.getElementById('delivery_location_latitude').value),
    delivery_location_longitude: parseFloat(document.getElementById('delivery_location_longitude').value),
    temperature: parseFloat(document.getElementById('temperature').value),
    humidity: parseFloat(document.getElementById('humidity').value),
    precipitation: parseFloat(document.getElementById('precipitation').value),
    traffic_level: document.getElementById('traffic_level').value,
    order_type: document.getElementById('order_type').value,
    vehicle_type: document.getElementById('vehicle_type').value,
    weather_description: document.getElementById('weather_description').value
  };
 
  submitBtn.disabled = true;
  submitBtn.textContent = 'Predicting…';
 
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
 
    if (!res.ok) {
      const text = await res.text();
      throw new Error('Server returned ' + res.status + ': ' + text);
    }
 
    const data = await res.json();
    const minutes = data.predicted_delivery_time_minutes;
 
    statusDot.className = 'status-dot live';
    statusText.textContent = 'Connected';
 
    if (typeof minutes === 'number') {
      figureNum.textContent = minutes.toFixed(1);
      figureUnit.textContent = 'min';
      setGauge((minutes / GAUGE_MAX_MINUTES) * 100);
      gaugeState.textContent = 'Estimate ready.';
    } else {
      figureNum.textContent = '—';
      figureUnit.textContent = '';
      setGauge(0);
      gaugeState.textContent = 'No estimate returned.';
    }
 
    resultDetail.innerHTML = '';
    const meta = document.createElement('div');
    meta.innerHTML =
      '<div class="meta-row"><span class="k">Distance</span><span class="v">' + payload.distance_km + ' km</span></div>' +
      '<div class="meta-row"><span class="k">Traffic</span><span class="v">' + payload.traffic_level + '</span></div>' +
      '<div class="meta-row"><span class="k">Weather</span><span class="v">' + payload.weather_description + '</span></div>';
    resultDetail.appendChild(meta);
 
    const notice = document.createElement('div');
    if (data.warning) {
      notice.className = 'notice warn';
      notice.innerHTML = iconWarn + '<span>' + data.warning + '</span>';
    } else {
      notice.className = 'notice ok';
      notice.innerHTML = iconOk + '<span>Dry-weather conditions — within the range the model was trained on.</span>';
    }
    resultDetail.appendChild(notice);
 
  } catch (err) {
    statusDot.className = 'status-dot down';
    statusText.textContent = 'Unreachable';
    errorMsg.textContent = 'Could not reach the API. Check that your FastAPI server is running and the endpoint above is correct. (' + err.message + ')';
    figureNum.textContent = '—';
    figureUnit.textContent = '';
    setGauge(0);
    gaugeState.textContent = 'Prediction failed — see error below the form.';
    resultDetail.innerHTML = '';
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Predict delivery time';
  }
});