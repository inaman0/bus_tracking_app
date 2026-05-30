import { useRef, useState } from 'react'
import useTrackingSocket from '../hooks/useTrackingSocket.js'
import React from 'react'

export default function TrackerPage () {
  const demoRoute = [
    [15.413479, 73.988246],
    [15.413583, 73.988266],
    [15.413627, 73.98826],
    [15.413671, 73.988242],
    [15.413698, 73.988225],
    [15.413721, 73.98821],
    [15.413751, 73.98819],
    [15.41379, 73.988167],
    [15.413812, 73.988138],
    [15.413845, 73.988119],

    [15.413863, 73.988104],
    [15.41388, 73.988092],
    [15.413891, 73.98808],
    [15.41392, 73.988061],
    [15.413938, 73.988047],
    [15.413957, 73.988033],
    [15.413978, 73.988017],
    [15.413999, 73.988001],
    [15.41402, 73.987986],
    [15.414042, 73.987967]
  ]
  const [trackingId] = useState('bus-101')

  const [watching, setWatching] = useState(false)
  const [demoRunning, setDemoRunning] = useState(false)

  const watchRef = useRef(null)
  const simulatorRef = useRef(null)

  const { socketRef } = useTrackingSocket(trackingId, 'tracker', () => {})
  const startDemoTracking = () => {
    let idx = 0

    simulatorRef.current = setInterval(() => {
      if (idx >= demoRoute.length) {
        idx = 0
      }

      const [lat, lng] = demoRoute[idx]

      socketRef.current?.emit('location-update', {
        trackingId,
        lat,
        lng,
        speed: 20,
        heading: 0,
        accuracy: 5,
        updatedAt: new Date().toISOString()
      })

      idx++
    }, 2000)

    setDemoRunning(true)
  }
  const stopDemoTracking = () => {
    clearInterval(simulatorRef.current)

    simulatorRef.current = null

    setDemoRunning(false)
  }
  const startTracking = () => {
    const id = navigator.geolocation.watchPosition(
      position => {
        const payload = {
          trackingId,
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          speed: position.coords.speed || 0,
          heading: position.coords.heading || 0,
          accuracy: position.coords.accuracy || 0,
          updatedAt: new Date().toISOString()
        }

        socketRef.current?.emit('location-update', payload)
      },

      console.error,

      {
        enableHighAccuracy: true,
        maximumAge: 10000,
        timeout: 30000
      }
    )

    watchRef.current = id

    setWatching(true)
  }

  const stopTracking = () => {
    navigator.geolocation.clearWatch(watchRef.current)

    socketRef.current?.emit('stop-tracking', { trackingId })

    setWatching(false)
  }

  return (
    <div>
      <h1>Tracker</h1>
      <button onClick={watching ? stopTracking : startTracking}>
        {watching ? 'Stop GPS' : 'Start GPS'}
      </button>
      <button onClick={demoRunning ? stopDemoTracking : startDemoTracking}>
        {demoRunning ? 'Stop Demo Route' : 'Start Demo Route'}
      </button>
      <br />
      <br />
      Viewer Link:
      <br />
      <a target='_blank' href={`/viewer?track=${trackingId}`}>
        Open Viewer
      </a>
    </div>
  )
}
