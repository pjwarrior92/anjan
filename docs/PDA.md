# Project Design Document (PDA)

## 1. Introduction
Electric Vehicles (EVs) are rapidly increasing, creating challenges in efficient charging and energy management. This project proposes a Smart IoT-based EV Charging Management System to monitor, control, and optimize EV charging using a web-based platform.

## 2. Problem Statement
Traditional EV charging systems lack real-time monitoring, smart scheduling, and efficient energy utilization. This leads to grid overload, inefficient charging, and poor user experience.

## 3. Objectives
- Develop a web-based system for EV charging monitoring.
- Provide real-time battery and charging status.
- Implement smart charging recommendations.
- Visualize data using analytics dashboards.

## 4. Scope of the Project
The current system uses simulation-based EV data and web-based monitoring. It can be extended to real IoT hardware integration in future stages.

## 5. Literature Motivation
Recent studies (2020-2025) show IoT can improve EV battery monitoring, predictive maintenance, and charging optimization, while challenges remain in cybersecurity, interoperability, and standardization.

## 6. Proposed System
The system consists of:
- User dashboard to monitor battery, charging state, and nearby stations.
- Admin-style global monitoring view (multi-vehicle).
- Backend server for data simulation, analytics, and charging recommendation.
- Extendable architecture to support Firebase/MongoDB and live sensors.

### Implemented Functional Blocks
- Authentication and role-based access control (User/Admin)
- IoT telemetry simulation for each EV:
       - SOC, SOH, Voltage, Current, Temperature, Power, Charging state
- Smart scheduling engine with departure-time and renewable-aware logic
- Risk scoring and anomaly alerts for predictive maintenance behavior
- Station visibility with slot availability
- Analytics and forecasting visual dashboards

## 7. System Architecture
```text
[EV Telemetry Simulator] ---> [Backend Services]
                                                    |  Auth + RBAC
                                                    |  Smart Engine
                                                    |  Alert Engine
                                                    |  Analytics Engine
                                                    v
                                             [Data Store Layer]
                                                    |
                                                    v
                        [User Dashboard]   [Admin Dashboard]
```

## 8. Methodology
- Simulate EV telemetry (battery percentage, health, charging state).
- Process telemetry in backend and compute recommendation score.
- Evaluate charging windows based on tariff and grid load profile.
- Display real-time status and analytics charts in dashboard.

### Smart Recommendation Logic
Recommendation score per hour combines:
- low grid load
- low tariff
- high renewable availability (optional preference)
- preferred charging window
- departure-hour constraints
- V2G-aware load penalty during high-load periods

The selected slot is the hour with maximum score, subject to urgency override when SOC is critical.

## 9. Tools and Technologies
- Frontend: HTML, CSS, JavaScript, Chart.js
- Backend: Node.js, Express
- Database (planned): Firebase Firestore or MongoDB
- IoT Integration (planned): MQTT/HTTP telemetry from BMS devices

### Security Controls (Implemented)
- Token-based session authentication
- Role-based endpoint protection
- User data isolation (users can access only own vehicles)

## 10. Key Features
- Real-time battery monitoring
- Smart charging recommendation
- Station availability panel
- Battery vs time and energy consumption analytics
- Alert-oriented charging urgency states (low/medium/high)
- Admin anomaly dashboard with severity levels
- Grid-tariff-renewable forecast visualization

## 11. Expected Results
- A functioning web dashboard for EV charging management
- Smart recommendations that reduce cost and grid stress
- Visual understanding of usage trends through analytics

## 12. Testing Plan
- API functional testing for all endpoints
- UI testing on desktop and mobile widths
- Input and edge-case checks for unavailable vehicle IDs
- Refresh-cycle validation for simulated real-time updates

### Additional Validation
- Role access validation (admin-only routes)
- Unauthorized access validation (401)
- Recommendation parameter validation (departure hour, toggles)

## 13. Future Enhancements
- Live IoT ingestion from EV battery packs
- User authentication and role separation
- AI model for demand forecasting and anomaly detection
- Mobile app integration
- Vehicle-to-Grid (V2G) optimization module

Note: Authentication and role separation are implemented in this version. Persistence, live IoT ingestion, and advanced ML can be added as Phase-2 deployment improvements.

## 14. Conclusion
This project demonstrates a practical IoT-driven EV charging management workflow with smart recommendation and analytics. It is suitable for final-year demonstration and scalable toward real industrial deployment.
