const express = require("express");
const cors = require("cors");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const GRID_LOAD_PROFILE = [
  42, 40, 38, 35, 34, 37, 46, 58, 66, 72, 75, 78,
  81, 85, 88, 84, 79, 74, 70, 63, 58, 53, 49, 45
];

const TARIFF_PROFILE = [
  4.0, 3.8, 3.7, 3.6, 3.5, 3.8, 4.4, 5.1, 5.8, 6.4, 6.7, 6.8,
  7.1, 7.4, 7.3, 7.0, 6.6, 6.2, 5.9, 5.4, 5.0, 4.6, 4.3, 4.1
];

const RENEWABLE_AVAILABILITY = [
  8, 7, 6, 5, 5, 6, 15, 28, 41, 53, 65, 74,
  78, 76, 69, 55, 41, 25, 14, 10, 8, 7, 7, 8
];

const chargingStations = [
  { id: "CS-01", name: "City Mall Fast Charge", area: "Noida Sector 18", distanceKm: 2.1, availableSlots: 3, totalSlots: 6, renewable: true },
  { id: "CS-02", name: "Tech Park EV Hub", area: "Greater Noida", distanceKm: 4.5, availableSlots: 1, totalSlots: 4, renewable: false },
  { id: "CS-03", name: "Metro Charging Point", area: "Botanical Garden", distanceKm: 5.2, availableSlots: 5, totalSlots: 8, renewable: true },
  { id: "CS-04", name: "Expressway Charger", area: "Yamuna Expressway", distanceKm: 7.8, availableSlots: 2, totalSlots: 5, renewable: false }
];

function hashPassword(password) {
  return crypto.createHash("sha256").update(password).digest("hex");
}

function generateId(prefix) {
  return `${prefix}-${crypto.randomBytes(3).toString("hex")}`;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

const users = [
  {
    id: "U-ADMIN",
    name: "Admin",
    email: "admin@ev.com",
    role: "admin",
    passwordHash: hashPassword("admin123")
  },
  {
    id: "U-ANJAN",
    name: "Anjan",
    email: "anjan@ev.com",
    role: "user",
    passwordHash: hashPassword("user123")
  },
  {
    id: "U-PRIYA",
    name: "Priya",
    email: "priya@ev.com",
    role: "user",
    passwordHash: hashPassword("user123")
  }
];

const sessions = new Map();

const vehicles = [
  {
    id: "EV-101",
    userId: "U-ANJAN",
    owner: "Anjan",
    location: { lat: 28.6139, lng: 77.209 },
    telemetry: {
      soc: 62,
      soh: 91,
      voltage: 392,
      current: 14,
      temperature: 31,
      powerKW: 5.5,
      chargingStatus: "idle",
      energyTodayKWh: 12.4,
      lastUpdated: new Date().toISOString()
    },
    history: []
  },
  {
    id: "EV-102",
    userId: "U-PRIYA",
    owner: "Priya",
    location: { lat: 28.5355, lng: 77.391 },
    telemetry: {
      soc: 34,
      soh: 87,
      voltage: 378,
      current: 46,
      temperature: 34,
      powerKW: 17.3,
      chargingStatus: "charging",
      energyTodayKWh: 18.1,
      lastUpdated: new Date().toISOString()
    },
    history: []
  },
  {
    id: "EV-103",
    userId: "U-ANJAN",
    owner: "Anjan",
    location: { lat: 28.4595, lng: 77.0266 },
    telemetry: {
      soc: 79,
      soh: 94,
      voltage: 401,
      current: 8,
      temperature: 30,
      powerKW: 3.1,
      chargingStatus: "idle",
      energyTodayKWh: 9.7,
      lastUpdated: new Date().toISOString()
    },
    history: []
  }
];

function toHourLabel(hour) {
  return `${String(hour).padStart(2, "0")}:00`;
}

function currentGridSnapshot() {
  const hour = new Date().getHours();
  const jitter = Math.random() * 4 - 2;
  return {
    hour,
    gridLoad: clamp(Number((GRID_LOAD_PROFILE[hour] + jitter).toFixed(1)), 20, 99),
    tariff: Number(TARIFF_PROFILE[hour].toFixed(2)),
    renewableAvailability: RENEWABLE_AVAILABILITY[hour]
  };
}

function vehicleRisk(vehicle) {
  const t = vehicle.telemetry;
  const risk = clamp(
    (t.temperature - 28) * 1.8 +
      (45 - t.soc) * 0.9 +
      (90 - t.soh) * 1.2 +
      (Math.abs(t.current) > 95 ? 18 : 0),
    0,
    100
  );

  const anomalyReasons = [];
  if (t.temperature >= 45) anomalyReasons.push("High battery temperature");
  if (Math.abs(t.current) >= 95) anomalyReasons.push("Abnormal charging/discharging current");
  if (t.soh <= 80) anomalyReasons.push("Battery health degradation");
  if (t.soc <= 20) anomalyReasons.push("Critical state of charge");

  return {
    score: Number(risk.toFixed(1)),
    status: risk >= 65 ? "critical" : risk >= 40 ? "warning" : "normal",
    reasons: anomalyReasons
  };
}

function simulateVehicle(vehicle) {
  const t = vehicle.telemetry;
  const jitter = Math.random() * 2 - 1;
  const solarBonus = currentGridSnapshot().renewableAvailability > 55 ? 0.4 : 0;

  if (t.soc <= 22) t.chargingStatus = "charging";
  if (t.soc >= 88) t.chargingStatus = "idle";

  if (t.chargingStatus === "charging") {
    t.current = clamp(t.current + 8 + jitter, 32, 110);
    t.powerKW = Number(clamp((t.current * t.voltage) / 1000, 4, 26).toFixed(1));
    t.soc = clamp(t.soc + 1.4 + solarBonus + Math.random() * 0.8, 8, 100);
    t.energyTodayKWh = Number(clamp(t.energyTodayKWh + t.powerKW / 14, 0, 60).toFixed(2));
  } else {
    t.current = clamp(t.current - 12 + jitter, -60, 22);
    t.powerKW = Number(clamp(Math.abs(t.current * t.voltage) / 1400, 0.8, 12).toFixed(1));
    t.soc = clamp(t.soc - (0.7 + Math.random() * 0.7), 8, 100);
  }

  t.temperature = Number(clamp(t.temperature + (t.chargingStatus === "charging" ? 0.6 : -0.2) + jitter, 24, 48).toFixed(1));
  t.voltage = Number(clamp(t.voltage + (Math.random() * 6 - 3), 340, 420).toFixed(1));
  t.soh = Number(clamp(t.soh - Math.random() * 0.01, 72, 100).toFixed(2));
  t.soc = Number(t.soc.toFixed(1));
  t.lastUpdated = new Date().toISOString();

  vehicle.history.push({
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    soc: t.soc,
    temperature: t.temperature,
    powerKW: t.powerKW,
    energyTodayKWh: t.energyTodayKWh
  });

  if (vehicle.history.length > 40) {
    vehicle.history.shift();
  }
}

function chargingRecommendation(vehicle, options) {
  const telemetry = vehicle.telemetry;
  const nowHour = new Date().getHours();
  const departureHour = Number.isFinite(options.departureHour)
    ? clamp(options.departureHour, 0, 23)
    : 8;
  const preferredWindow = options.preferredWindow || "night";
  const renewablePriority = options.renewablePriority !== false;
  const v2gEnabled = options.v2gEnabled === true;

  const targetSoc = telemetry.soc < 30 ? 90 : 80;
  const neededSoc = Math.max(0, targetSoc - telemetry.soc);
  const chargeRatePerHour = 18;
  const neededHours = Number((neededSoc / chargeRatePerHour).toFixed(1));

  const hourlyScores = Array.from({ length: 24 }, (_, hour) => {
    const beforeDeparturePenalty = departureHour >= hour ? 0 : 15;
    const windowBonus = preferredWindow === "night" && (hour >= 22 || hour <= 6)
      ? 16
      : preferredWindow === "day" && (hour >= 8 && hour <= 16)
        ? 12
        : 0;
    const renewableBonus = renewablePriority ? RENEWABLE_AVAILABILITY[hour] * 0.25 : 0;
    const v2gPenalty = v2gEnabled && GRID_LOAD_PROFILE[hour] > 82 ? 12 : 0;
    const score =
      (100 - GRID_LOAD_PROFILE[hour]) * 0.55 +
      (10 - TARIFF_PROFILE[hour]) * 8 +
      renewableBonus +
      windowBonus -
      beforeDeparturePenalty -
      v2gPenalty;

    return { hour, score: Number(score.toFixed(2)) };
  });

  hourlyScores.sort((a, b) => b.score - a.score);
  const bestHour = hourlyScores[0].hour;
  const urgency = telemetry.soc < 20 ? "critical" : telemetry.soc < 38 ? "high" : telemetry.soc < 55 ? "medium" : "low";
  const immediateStart = telemetry.soc < 20;

  const message = immediateStart
    ? "SOC is critical. Start now, then continue at off-peak period."
    : `Recommended charging at ${toHourLabel(bestHour)} with lower tariff and better grid/renewable conditions.`;

  return {
    urgency,
    immediateStart,
    recommendedStart: toHourLabel(bestHour),
    estimatedTariff: Number(TARIFF_PROFILE[bestHour].toFixed(2)),
    estimatedRenewableAvailability: RENEWABLE_AVAILABILITY[bestHour],
    estimatedGridLoad: GRID_LOAD_PROFILE[bestHour],
    departureHour: toHourLabel(departureHour),
    preferredWindow,
    renewablePriority,
    v2gEnabled,
    neededChargeHours: neededHours,
    targetSoc,
    message
  };
}

function publicVehicleView(vehicle) {
  const risk = vehicleRisk(vehicle);
  return {
    id: vehicle.id,
    owner: vehicle.owner,
    userId: vehicle.userId,
    location: vehicle.location,
    telemetry: vehicle.telemetry,
    risk
  };
}

function auth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token || !sessions.has(token)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  req.session = sessions.get(token);
  req.token = token;
  next();
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.session || req.session.role !== role) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    next();
  };
}

setInterval(() => {
  vehicles.forEach(simulateVehicle);
}, 6000);

app.post("/api/auth/register", (req, res) => {
  const { name, email, password } = req.body || {};

  if (!name || !email || !password) {
    res.status(400).json({ error: "name, email, password are required" });
    return;
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  if (users.some((item) => item.email === normalizedEmail)) {
    res.status(409).json({ error: "Email already registered" });
    return;
  }

  const newUser = {
    id: generateId("U"),
    name: String(name).trim(),
    email: normalizedEmail,
    role: "user",
    passwordHash: hashPassword(String(password))
  };

  users.push(newUser);

  const demoVehicle = {
    id: generateId("EV"),
    userId: newUser.id,
    owner: newUser.name,
    location: { lat: 28.58, lng: 77.31 },
    telemetry: {
      soc: 58,
      soh: 92,
      voltage: 390,
      current: 10,
      temperature: 30,
      powerKW: 4,
      chargingStatus: "idle",
      energyTodayKWh: 6.5,
      lastUpdated: new Date().toISOString()
    },
    history: []
  };
  vehicles.push(demoVehicle);

  res.status(201).json({ message: "Registered successfully" });
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body || {};
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const user = users.find((item) => item.email === normalizedEmail);

  if (!user || user.passwordHash !== hashPassword(String(password || ""))) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const token = crypto.randomBytes(24).toString("hex");
  sessions.set(token, {
    userId: user.id,
    name: user.name,
    email: user.email,
    role: user.role
  });

  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  });
});

app.post("/api/auth/logout", auth, (req, res) => {
  sessions.delete(req.token);
  res.json({ message: "Logged out" });
});

app.get("/api/auth/me", auth, (req, res) => {
  res.json({ user: req.session });
});

app.get("/api/grid/status", auth, (_req, res) => {
  res.json({ snapshot: currentGridSnapshot() });
});

app.get("/api/stations", auth, (_req, res) => {
  res.json({ stations: chargingStations });
});

app.get("/api/vehicles", auth, (req, res) => {
  const list = req.session.role === "admin"
    ? vehicles
    : vehicles.filter((item) => item.userId === req.session.userId);
  res.json({ vehicles: list.map(publicVehicleView) });
});

app.get("/api/vehicles/:vehicleId", auth, (req, res) => {
  const vehicle = vehicles.find((item) => item.id === req.params.vehicleId);
  if (!vehicle) {
    res.status(404).json({ error: "Vehicle not found" });
    return;
  }

  if (req.session.role !== "admin" && vehicle.userId !== req.session.userId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  res.json({ vehicle: publicVehicleView(vehicle) });
});

app.get("/api/vehicles/:vehicleId/recommendation", auth, (req, res) => {
  const vehicle = vehicles.find((item) => item.id === req.params.vehicleId);
  if (!vehicle) {
    res.status(404).json({ error: "Vehicle not found" });
    return;
  }

  if (req.session.role !== "admin" && vehicle.userId !== req.session.userId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const recommendation = chargingRecommendation(vehicle, {
    departureHour: Number(req.query.departureHour),
    preferredWindow: req.query.preferredWindow,
    renewablePriority: req.query.renewablePriority !== "false",
    v2gEnabled: req.query.v2gEnabled === "true"
  });

  res.json({
    vehicleId: vehicle.id,
    recommendation
  });
});

app.get("/api/vehicles/:vehicleId/history", auth, (req, res) => {
  const vehicle = vehicles.find((item) => item.id === req.params.vehicleId);
  if (!vehicle) {
    res.status(404).json({ error: "Vehicle not found" });
    return;
  }

  if (req.session.role !== "admin" && vehicle.userId !== req.session.userId) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  res.json({
    history: vehicle.history,
    telemetry: vehicle.telemetry
  });
});

app.get("/api/analytics/user", auth, (req, res) => {
  const list = req.session.role === "admin"
    ? vehicles
    : vehicles.filter((item) => item.userId === req.session.userId);

  const points = Array.from({ length: 12 }, (_, i) => {
    const idx = i - 12;
    const socValues = list.map((v) => (v.history[v.history.length + idx] || v.history[0] || { soc: v.telemetry.soc }).soc);
    const energyValues = list.map((v) => (v.history[v.history.length + idx] || v.history[0] || { energyTodayKWh: v.telemetry.energyTodayKWh }).energyTodayKWh);
    const avgSoc = socValues.reduce((a, b) => a + b, 0) / Math.max(1, socValues.length);
    const totalEnergy = energyValues.reduce((a, b) => a + b, 0);
    const stamp = new Date(Date.now() - (11 - i) * 5 * 60 * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return {
      time: stamp,
      battery: Number(avgSoc.toFixed(1)),
      energy: Number(totalEnergy.toFixed(1))
    };
  });

  res.json({
    timeseries: points,
    gridLoad: GRID_LOAD_PROFILE,
    tariff: TARIFF_PROFILE,
    renewable: RENEWABLE_AVAILABILITY
  });
});

app.get("/api/admin/fleet", auth, requireRole("admin"), (_req, res) => {
  const enriched = vehicles.map((vehicle) => {
    return publicVehicleView(vehicle);
  });

  const alerts = enriched
    .filter((item) => item.risk.status !== "normal")
    .map((item) => ({
      vehicleId: item.id,
      owner: item.owner,
      riskScore: item.risk.score,
      severity: item.risk.status,
      reasons: item.risk.reasons,
      timestamp: item.telemetry.lastUpdated
    }));

  const avgSoc = enriched.reduce((sum, v) => sum + v.telemetry.soc, 0) / Math.max(1, enriched.length);
  const avgSoh = enriched.reduce((sum, v) => sum + v.telemetry.soh, 0) / Math.max(1, enriched.length);

  res.json({
    kpis: {
      totalVehicles: enriched.length,
      chargingNow: enriched.filter((v) => v.telemetry.chargingStatus === "charging").length,
      criticalAlerts: alerts.filter((a) => a.severity === "critical").length,
      avgSoc: Number(avgSoc.toFixed(1)),
      avgSoh: Number(avgSoh.toFixed(1))
    },
    vehicles: enriched,
    alerts
  });
});

app.get("/api/admin/alerts", auth, requireRole("admin"), (_req, res) => {
  const alerts = vehicles
    .map((vehicle) => ({ vehicle, risk: vehicleRisk(vehicle) }))
    .filter((entry) => entry.risk.status !== "normal")
    .map((entry) => ({
      vehicleId: entry.vehicle.id,
      owner: entry.vehicle.owner,
      severity: entry.risk.status,
      score: entry.risk.score,
      reasons: entry.risk.reasons,
      telemetry: entry.vehicle.telemetry
    }));

  res.json({ alerts });
});

app.get("/api/admin/grid-forecast", auth, requireRole("admin"), (_req, res) => {
  const forecast = GRID_LOAD_PROFILE.map((load, hour) => ({
    hour: toHourLabel(hour),
    gridLoad: load,
    tariff: TARIFF_PROFILE[hour],
    renewable: RENEWABLE_AVAILABILITY[hour]
  }));

  res.json({ forecast });
});

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API route not found" });
});

app.use((_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Smart EV Charging app running at http://localhost:${PORT}`);
  console.log("Demo accounts -> admin@ev.com/admin123, anjan@ev.com/user123");
});