import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import React from "react";
import TrackingMap from '../components/TrackingMap.jsx'
import useTrackingSocket from '../hooks/useTrackingSocket.js'

export default function ViewerPage () {
  const [params] = useSearchParams()

  const trackingId = params.get('track') || 'bus-101'

  const [location, setLocation] = useState(null)

  const handleLocation = useMemo(() => loc => setLocation(loc), [])

  useTrackingSocket(
    trackingId,
    "viewer",
    handleLocation
  )

  return (
    <div>

      <TrackingMap
        location={location}
        destination={null}
        routeGeoJson={null}
        followBus={true}
      />
    </div>
  )
}
