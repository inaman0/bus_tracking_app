# Live Bus Tracking App

React + Node.js live GPS tracking website using OpenStreetMap tiles, OSRM
routing, and Socket.IO real-time location updates.

## Run locally

Backend:

```bash
cd backend
npm install
npm run dev
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

Use **Tracker** mode on the device/person being tracked. Use **Viewer** mode
with the same Tracking ID on any other device to see live updates.

## Environment variables

Backend:

- `PORT` defaults to `5001`
- `CLIENT_ORIGIN` defaults to `http://localhost:5173`
- `OSRM_BASE_URL` defaults to `https://router.project-osrm.org`

Frontend:

- `VITE_API_URL` defaults to `http://localhost:5001`
