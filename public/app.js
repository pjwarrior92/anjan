const authView = document.getElementById("authView");
const appView = document.getElementById("appView");
const userBadge = document.getElementById("userBadge");
const authMessage = document.getElementById("authMessage");
const logoutBtn = document.getElementById("logoutBtn");
const pageSubtitle = document.getElementById("pageSubtitle");
const navTabs = document.getElementById("navTabs");
const tabPanels = Array.from(document.querySelectorAll(".tab-panel"));

const vehicleCards = document.getElementById("vehicleCards");
const stationTable = document.getElementById("stationTable");
const recommendationBox = document.getElementById("recommendation");
const overviewKpis = document.getElementById("overviewKpis");
const vehicleSelect = document.getElementById("vehicleSelect");
const runRecommendationBtn = document.getElementById("runRecommendationBtn");

const departureHourInput = document.getElementById("departureHour");
const preferredWindowInput = document.getElementById("preferredWindow");
const renewablePriorityInput = document.getElementById("renewablePriority");
const v2gEnabledInput = document.getElementById("v2gEnabled");

let selectedVehicleId = null;
let currentVehicles = [];
let session = {
  token: localStorage.getItem("ev_token") || null,
  user: JSON.parse(localStorage.getItem("ev_user") || "null")
};

let batteryChart;
let energyChart;
let gridChart;

async function apiFetch(url, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  if (session.token) {
    headers.Authorization = `Bearer ${session.token}`;
  }

  const res = await fetch(url, {
    ...options,
    headers
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed: ${url}`);
  }
  return data;
}

function setSession(token, user) {
  session = { token, user };
  localStorage.setItem("ev_token", token);
  localStorage.setItem("ev_user", JSON.stringify(user));
}

function clearSession() {
  session = { token: null, user: null };
  localStorage.removeItem("ev_token");
  localStorage.removeItem("ev_user");
}

function showMessage(text, isError = false) {
  authMessage.textContent = text;
  authMessage.className = `auth-message ${isError ? "error" : "ok"}`;
}

function switchTab(tabName) {
  const allButtons = Array.from(navTabs.querySelectorAll(".nav-btn"));
  allButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });

  tabPanels.forEach((panel) => {
    panel.classList.toggle("active", panel.id === `tab-${tabName}`);
  });

  const subtitleMap = {
    overview: "Live monitoring and control panel",
    recommendation: "Select vehicle and get optimized charging time",
    stations: "Find nearby charging points and availability",
    analytics: "Battery and energy trends",
    "admin-fleet": "Fleet-wide telemetry and KPIs",
    "admin-alerts": "Risk alerts and anomaly monitoring",
    "admin-forecast": "Grid load, tariff, and renewable forecast"
  };
  pageSubtitle.textContent = subtitleMap[tabName] || "Dashboard";
}

function populateVehicleSelect(vehicles) {
  if (!vehicleSelect) return;

  vehicleSelect.innerHTML = vehicles
    .map((v) => `<option value="${v.id}">${v.id} - ${v.owner}</option>`)
    .join("");

  if (!selectedVehicleId && vehicles.length > 0) {
    selectedVehicleId = vehicles[0].id;
  }

  if (selectedVehicleId) {
    vehicleSelect.value = selectedVehicleId;
  }
}

function renderOverviewKpis(vehicles) {
  const chargingNow = vehicles.filter((v) => v.telemetry.chargingStatus === "charging").length;
  const avgSoc = vehicles.length
    ? vehicles.reduce((sum, v) => sum + v.telemetry.soc, 0) / vehicles.length
    : 0;
  const avgTemp = vehicles.length
    ? vehicles.reduce((sum, v) => sum + v.telemetry.temperature, 0) / vehicles.length
    : 0;
  const highRisk = vehicles.filter((v) => v.risk.status !== "normal").length;

  overviewKpis.innerHTML = `
    <div class="kpi-box"><strong>${vehicles.length}</strong><span>Total Visible EVs</span></div>
    <div class="kpi-box"><strong>${chargingNow}</strong><span>Charging Now</span></div>
    <div class="kpi-box"><strong>${avgSoc.toFixed(1)}%</strong><span>Average SOC</span></div>
    <div class="kpi-box"><strong>${avgTemp.toFixed(1)}C</strong><span>Average Temperature</span></div>
    <div class="kpi-box"><strong>${highRisk}</strong><span>Vehicles at Risk</span></div>
  `;
}

function renderVehicles(vehicles) {
  vehicleCards.innerHTML = "";
  currentVehicles = vehicles;
  vehicles.forEach((v) => {
    const t = v.telemetry;
    const el = document.createElement("div");
    el.className = "vehicle-item";
    el.innerHTML = `
      <div class="vehicle-id">${v.id}</div>
      <div class="meta">Owner: ${v.owner}</div>
      <div class="meta">SOC: ${t.soc.toFixed(1)}% | SOH: ${t.soh.toFixed(1)}%</div>
      <div class="meta">V: ${t.voltage}V | I: ${t.current}A | Temp: ${t.temperature}C</div>
      <span class="badge ${t.chargingStatus}">${t.chargingStatus}</span>
      <span class="risk ${v.risk.status}">Risk: ${v.risk.score}</span>
    `;

    el.addEventListener("click", () => {
      selectedVehicleId = v.id;
      if (vehicleSelect) vehicleSelect.value = v.id;
      loadRecommendation();
    });

    vehicleCards.appendChild(el);
  });

  if (!selectedVehicleId && vehicles.length > 0) {
    selectedVehicleId = vehicles[0].id;
  }

  populateVehicleSelect(vehicles);
  renderOverviewKpis(vehicles);
}

function renderStations(stations) {
  const rows = stations
    .map(
      (s) => `
      <tr>
        <td>${s.name}</td>
        <td>${s.area}</td>
        <td>${s.distanceKm} km</td>
        <td>${s.availableSlots}/${s.totalSlots}</td>
        <td>${s.renewable ? "Yes" : "No"}</td>
      </tr>
    `
    )
    .join("");

  stationTable.innerHTML = `
    <table class="station-table">
      <thead>
        <tr>
          <th>Station</th>
          <th>Area</th>
          <th>Distance</th>
          <th>Available Slots</th>
          <th>Renewable</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

async function loadRecommendation() {
  if (vehicleSelect && vehicleSelect.value) {
    selectedVehicleId = vehicleSelect.value;
  }

  if (!selectedVehicleId) {
    recommendationBox.textContent = "No vehicle selected";
    return;
  }

  const query = new URLSearchParams({
    departureHour: departureHourInput.value,
    preferredWindow: preferredWindowInput.value,
    renewablePriority: renewablePriorityInput.checked,
    v2gEnabled: v2gEnabledInput.checked
  });

  const data = await apiFetch(`/api/vehicles/${selectedVehicleId}/recommendation?${query.toString()}`);
  const r = data.recommendation;
  recommendationBox.innerHTML = `
    <strong>Vehicle:</strong> ${selectedVehicleId}<br>
    <strong>Urgency:</strong> ${r.urgency}<br>
    <strong>Recommended Start:</strong> ${r.recommendedStart}<br>
    <strong>Departure:</strong> ${r.departureHour}<br>
    <strong>Target SOC:</strong> ${r.targetSoc}% (${r.neededChargeHours} hours needed)<br>
    <strong>Tariff:</strong> Rs ${r.estimatedTariff}/kWh<br>
    <strong>Grid Load:</strong> ${r.estimatedGridLoad}% | <strong>Renewable:</strong> ${r.estimatedRenewableAvailability}%<br>
    <strong>Suggestion:</strong> ${r.message}
  `;
}

function drawUserCharts(analytics) {
  const labels = analytics.timeseries.map((x) => x.time);
  const batteryValues = analytics.timeseries.map((x) => x.battery);
  const energyValues = analytics.timeseries.map((x) => x.energy);

  if (batteryChart) batteryChart.destroy();
  if (energyChart) energyChart.destroy();

  batteryChart = new Chart(document.getElementById("batteryChart"), {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Average SOC %",
          data: batteryValues,
          borderColor: "#1649d8",
          backgroundColor: "rgba(22,73,216,0.15)",
          fill: true,
          tension: 0.35,
          borderWidth: 2
        }
      ]
    },
    options: { responsive: true }
  });

  energyChart = new Chart(document.getElementById("energyChart"), {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Energy (kWh)",
          data: energyValues,
          backgroundColor: "rgba(0,150,137,0.78)",
          borderRadius: 8
        }
      ]
    },
    options: { responsive: true }
  });
}

function renderAdminKpis(kpis) {
  const target = document.getElementById("adminKpis");
  target.innerHTML = `
    <div class="kpi-box"><strong>${kpis.totalVehicles}</strong><span>Total EVs</span></div>
    <div class="kpi-box"><strong>${kpis.chargingNow}</strong><span>Charging Now</span></div>
    <div class="kpi-box"><strong>${kpis.criticalAlerts}</strong><span>Critical Alerts</span></div>
    <div class="kpi-box"><strong>${kpis.avgSoc}%</strong><span>Avg SOC</span></div>
    <div class="kpi-box"><strong>${kpis.avgSoh}%</strong><span>Avg SOH</span></div>
  `;
}

function renderAdminAlerts(alerts) {
  const target = document.getElementById("alertTable");
  if (!alerts.length) {
    target.innerHTML = "<p>No active alerts.</p>";
    return;
  }

  target.innerHTML = `
    <table class="station-table">
      <thead><tr><th>Vehicle</th><th>Owner</th><th>Severity</th><th>Score</th><th>Reasons</th></tr></thead>
      <tbody>
        ${alerts
          .map(
            (a) => `
              <tr>
                <td>${a.vehicleId}</td>
                <td>${a.owner}</td>
                <td>${a.severity}</td>
                <td>${a.riskScore}</td>
                <td>${a.reasons.join(", ") || "N/A"}</td>
              </tr>
            `
          )
          .join("")}
      </tbody>
    </table>
  `;
}

function renderAdminVehicles(vehicles) {
  const target = document.getElementById("adminVehicleTable");
  target.innerHTML = `
    <table class="station-table">
      <thead><tr><th>Vehicle</th><th>Owner</th><th>SOC</th><th>SOH</th><th>Temp</th><th>Status</th><th>Risk</th></tr></thead>
      <tbody>
        ${vehicles
          .map(
            (v) => `
              <tr>
                <td>${v.id}</td>
                <td>${v.owner}</td>
                <td>${v.telemetry.soc}%</td>
                <td>${v.telemetry.soh}%</td>
                <td>${v.telemetry.temperature}C</td>
                <td>${v.telemetry.chargingStatus}</td>
                <td>${v.risk.status} (${v.risk.score})</td>
              </tr>
            `
          )
          .join("")}
      </tbody>
    </table>
  `;
}

function drawGridChart(forecast) {
  const labels = forecast.map((f) => f.hour);
  const gridLoad = forecast.map((f) => f.gridLoad);
  const tariff = forecast.map((f) => f.tariff);
  const renewable = forecast.map((f) => f.renewable);

  if (gridChart) gridChart.destroy();

  gridChart = new Chart(document.getElementById("gridChart"), {
    type: "line",
    data: {
      labels,
      datasets: [
        { label: "Grid Load %", data: gridLoad, borderColor: "#d94b2b", tension: 0.25 },
        { label: "Tariff Rs/kWh", data: tariff, borderColor: "#2244d8", tension: 0.25 },
        { label: "Renewable %", data: renewable, borderColor: "#009689", tension: 0.25 }
      ]
    },
    options: { responsive: true }
  });
}

async function loadUserDashboard() {
  const [vehiclesResponse, stationsResponse, analyticsResponse] = await Promise.all([
    apiFetch("/api/vehicles"),
    apiFetch("/api/stations"),
    apiFetch("/api/analytics/user")
  ]);

  renderVehicles(vehiclesResponse.vehicles);
  renderStations(stationsResponse.stations);
  drawUserCharts(analyticsResponse);
  if (selectedVehicleId) {
    await loadRecommendation();
  }
}

async function loadAdminDashboard() {
  const [fleetResponse, gridResponse] = await Promise.all([
    apiFetch("/api/admin/fleet"),
    apiFetch("/api/admin/grid-forecast")
  ]);

  renderAdminKpis(fleetResponse.kpis);
  renderAdminAlerts(fleetResponse.alerts);
  renderAdminVehicles(fleetResponse.vehicles);
  drawGridChart(gridResponse.forecast);
}

async function bootApp() {
  if (!session.token || !session.user) {
    authView.classList.remove("hidden");
    appView.classList.add("hidden");
    return;
  }

  authView.classList.add("hidden");
  appView.classList.remove("hidden");

  userBadge.textContent = `${session.user.name} (${session.user.role})`;

  const isAdmin = session.user.role === "admin";
  document.querySelectorAll(".admin-only").forEach((el) => {
    el.classList.toggle("hidden", !isAdmin);
  });
  document.querySelectorAll(".user-only").forEach((el) => {
    el.classList.toggle("hidden", isAdmin);
  });

  if (isAdmin) {
    switchTab("admin-fleet");
    await loadAdminDashboard();
  } else {
    switchTab("overview");
    await loadUserDashboard();
  }
}

document.getElementById("loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const data = await apiFetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: document.getElementById("loginEmail").value,
        password: document.getElementById("loginPassword").value
      })
    });

    setSession(data.token, data.user);
    showMessage("Login successful.");
    await bootApp();
  } catch (error) {
    showMessage(error.message, true);
  }
});

document.getElementById("registerForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await apiFetch("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: document.getElementById("registerName").value,
        email: document.getElementById("registerEmail").value,
        password: document.getElementById("registerPassword").value
      })
    });
    showMessage("Registration successful. Please login now.");
  } catch (error) {
    showMessage(error.message, true);
  }
});

logoutBtn.addEventListener("click", async () => {
  try {
    if (session.token) {
      await apiFetch("/api/auth/logout", { method: "POST" });
    }
  } catch (_error) {
    // Ignore logout network errors and clear local session anyway.
  }
  clearSession();
  currentVehicles = [];
  selectedVehicleId = null;
  await bootApp();
});

[departureHourInput, preferredWindowInput, renewablePriorityInput, v2gEnabledInput, vehicleSelect].forEach((el) => {
  el.addEventListener("change", () => {
    if (session.user?.role === "user") {
      loadRecommendation().catch((error) => {
        recommendationBox.textContent = error.message;
      });
    }
  });
});

runRecommendationBtn.addEventListener("click", () => {
  loadRecommendation().catch((error) => {
    recommendationBox.textContent = error.message;
  });
});

navTabs.addEventListener("click", (event) => {
  const button = event.target.closest(".nav-btn");
  if (!button) return;
  if (button.classList.contains("hidden")) return;

  switchTab(button.dataset.tab);
});

setInterval(async () => {
  if (!session.token || !session.user) {
    return;
  }

  try {
    if (session.user.role === "admin") {
      await loadAdminDashboard();
    } else {
      await loadUserDashboard();
    }
  } catch (_error) {
    // Silent refresh failure handling to avoid dashboard flicker.
  }
}, 15000);

bootApp().catch((error) => {
  showMessage(error.message, true);
});