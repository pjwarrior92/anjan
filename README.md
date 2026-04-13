# Smart IoT-Based EV Charging Management System

Full final-year project implementation based on the EV charging IoT review paper.

## Implemented Modules

### 1) User Module
- Register and Login
- View owned vehicles only
- View telemetry: SOC, SOH, voltage, current, temperature, charging status
- Smart charging recommendation with controls:
	- departure hour
	- preferred window (day/night/evening)
	- renewable priority toggle
	- V2G toggle

### 2) Admin Module
- Login as admin
- Fleet-wide KPIs
- Fleet alerts and anomaly table
- Grid/tariff/renewable forecast chart
- All-vehicle telemetry monitoring

### 3) Smart Engine Module
- Charging recommendation using:
	- battery status
	- tariff profile
	- grid load profile
	- renewable availability profile
	- departure constraints
	- V2G consideration
- Risk scoring and anomaly reasoning (temperature/current/SOH/SOC thresholds)

### 4) IoT Simulation Module
- Continuous telemetry generation for each EV
- Maintains telemetry history for analytics
- Dynamic charging/discharging behavior

## Tech Stack
- Frontend: HTML, CSS, JavaScript, Chart.js
- Backend: Node.js, Express
- Auth: custom token-based session (demo-ready)
- Data: in-memory (replaceable by Firebase/MongoDB/MQTT)

## Demo Credentials
- Admin: admin@ev.com / admin123
- User: anjan@ev.com / user123
- User: priya@ev.com / user123

## Run
1. npm install
2. npm run dev
3. Open http://localhost:3000

## API Summary

### Auth
- POST /api/auth/register
- POST /api/auth/login
- POST /api/auth/logout
- GET /api/auth/me

### User/Common (token required)
- GET /api/grid/status
- GET /api/stations
- GET /api/vehicles
- GET /api/vehicles/:vehicleId
- GET /api/vehicles/:vehicleId/history
- GET /api/vehicles/:vehicleId/recommendation
- GET /api/analytics/user

### Admin only
- GET /api/admin/fleet
- GET /api/admin/alerts
- GET /api/admin/grid-forecast

## Project Structure
- server.js
- public/index.html
- public/styles.css
- public/app.js
- docs/PDA.md

## Paper Alignment
This implementation directly covers the paper goals:
- battery monitoring
- smart charging optimization
- user/admin applications
- grid-aware scheduling
- predictive maintenance style alerts
- renewable and V2G-aware logic

## Next Optional Upgrade
- Replace token auth with JWT + bcrypt
- Connect Firestore/MongoDB persistence
- Integrate live map APIs and MQTT data stream
