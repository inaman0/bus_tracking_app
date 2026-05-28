const express = require("express");
const http = require("http");
const cors = require("cors");
const axios = require("axios");
const { Server } = require("socket.io");

const PORT = process.env.PORT || 5001;
const HOST = process.env.HOST || "127.0.0.1";
const CLIENT_ORIGINS = (
  process.env.CLIENT_ORIGIN ||
  "http://localhost:5173,http://127.0.0.1:5173"
)
  .split(",")
  .map((origin) => origin.trim());
const OSRM_BASE_URL =
  process.env.OSRM_BASE_URL || "https://router.project-osrm.org";

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: CLIENT_ORIGINS,
    methods: ["GET", "POST"],
  },
});

const trackedLocations = new Map();

app.use(cors({ origin: CLIENT_ORIGINS }));
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/route", async (req, res) => {
  const { fromLat, fromLng, toLat, toLng } = req.query;
  const coords = [fromLat, fromLng, toLat, toLng].map(Number);

  if (coords.some((coord) => Number.isNaN(coord))) {
    return res.status(400).json({
      error: "fromLat, fromLng, toLat, and toLng query params are required.",
    });
  }

  try {
    const [startLat, startLng, endLat, endLng] = coords;
    const routeUrl = `${OSRM_BASE_URL}/route/v1/driving/${startLng},${startLat};${endLng},${endLat}`;
    const response = await axios.get(routeUrl, {
      params: {
        overview: "full",
        geometries: "geojson",
        steps: false,
      },
      timeout: 10000,
    });

    res.json(response.data);
  } catch (error) {
    res.status(502).json({
      error: "Unable to fetch route from OSRM.",
      details: error.response?.data?.message || error.message,
    });
  }
});

io.on("connection", (socket) => {
  socket.on("join-tracking", ({ trackingId }) => {
    if (!trackingId) return;

    socket.join(trackingId);
    const lastLocation = trackedLocations.get(trackingId);
    if (lastLocation) {
      socket.emit("location-update", lastLocation);
    }
  });

  socket.on("location-update", (payload) => {
    if (!payload?.trackingId) return;

    const location = {
      trackingId: String(payload.trackingId),
      lat: Number(payload.lat),
      lng: Number(payload.lng),
      speed: Number(payload.speed || 0),
      heading: Number(payload.heading || 0),
      accuracy: Number(payload.accuracy || 0),
      updatedAt: new Date().toISOString(),
    };

    if (Number.isNaN(location.lat) || Number.isNaN(location.lng)) return;

    trackedLocations.set(location.trackingId, location);
    io.to(location.trackingId).emit("location-update", location);
  });

  socket.on("stop-tracking", ({ trackingId }) => {
    if (!trackingId) return;
    trackedLocations.delete(trackingId);
    io.to(trackingId).emit("tracking-stopped", { trackingId });
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Tracking server running on http://${HOST}:${PORT}`);
});
