const express = require('express')
const http = require('http')
const cors = require('cors')
const axios = require('axios')
const { Server } = require('socket.io')

const PORT = process.env.PORT || 5001

const HOST = process.env.HOST || '127.0.0.1'

const CLIENT_ORIGINS = (
  process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173'
)
  .split(',')
  .map(v => v.trim())

const OSRM_BASE_URL =
  process.env.OSRM_BASE_URL || 'https://router.project-osrm.org'

const app = express()

const server = http.createServer(app)

const io = new Server(server, {
  cors: {
    origin: CLIENT_ORIGINS,
    methods: ['GET', 'POST']
  }
})

app.use(
  cors({
    origin: CLIENT_ORIGINS
  })
)

app.use(express.json())

const trackedLocations = new Map()

/*
trackingId -> Set(socketIds)
*/
const trackerSockets = new Map()

app.get('/health', (_, res) => {
  res.json({
    ok: true
  })
})

app.get('/api/route', async (req, res) => {
  const { fromLat, fromLng, toLat, toLng } = req.query

  const coords = [fromLat, fromLng, toLat, toLng].map(Number)

  if (coords.some(n => Number.isNaN(n))) {
    return res.status(400).json({
      error: 'Missing coordinates'
    })
  }

  try {
    const [startLat, startLng, endLat, endLng] = coords

    const response = await axios.get(
      `${OSRM_BASE_URL}/route/v1/driving/${startLng},${startLat};${endLng},${endLat}`,
      {
        params: {
          overview: 'full',
          geometries: 'geojson',
          steps: false
        }
      }
    )

    res.json(response.data)
  } catch (error) {
    res.status(502).json({
      error: 'OSRM failed',

      details: error.message
    })
  }
})

io.on('connection', socket => {
  // console.log('connected:', socket.id)

  socket.on('join-tracker', ({ trackingId }) => {
    if (!trackingId) return

    socket.data.role = 'tracker'

    socket.data.trackingId = trackingId

    socket.join(trackingId)

    if (!trackerSockets.has(trackingId)) {
      trackerSockets.set(trackingId, new Set())
    }

    trackerSockets.get(trackingId).add(socket.id)

    socket.emit('tracker-ready', {
      trackingId
    })
  })

  /*
    VIEWER JOINS
    */

  socket.on('join-viewer', ({ trackingId }) => {
    if (!trackingId) return

    socket.data.role = 'viewer'

    socket.data.trackingId = trackingId

    socket.join(trackingId)

    const lastLocation = trackedLocations.get(trackingId)

    if (lastLocation) {
      socket.emit('location-update', lastLocation)
    }

    socket.emit('viewer-ready', {
      trackingId
    })
  })

  socket.on('location-update', payload => {
    if (socket.data.role !== 'tracker') return

    if (!payload?.trackingId) return

    const location = {
      trackingId: payload.trackingId,

      lat: Number(payload.lat),
      lng: Number(payload.lng),
      speed: Number(payload.speed || 0),
      heading: Number(payload.heading || 0),
      accuracy: Number(payload.accuracy || 0),
      updatedAt: new Date().toISOString()
    }

    trackedLocations.set(location.trackingId, location)

    io.to(location.trackingId).emit('location-update', location)
  })

  socket.on('stop-tracking', ({ trackingId }) => {
    trackedLocations.delete(trackingId)

    io.to(trackingId).emit('tracking-stopped', { trackingId })
  })

  socket.on('disconnect', () => {
    const { trackingId, role } = socket.data

    if (role === 'tracker' && trackingId) {
      const trackers = trackerSockets.get(trackingId)

      if (trackers) {
        trackers.delete(socket.id)

        if (trackers.size === 0) {
          trackerSockets.delete(trackingId)

          io.to(trackingId).emit('tracker-offline', {
            trackingId
          })
        }
      }
    }

    // console.log('disconnected:', socket.id)
  })
})

server.listen(PORT, HOST, () => {
  console.log(`running http://${HOST}:${PORT}`)
})
