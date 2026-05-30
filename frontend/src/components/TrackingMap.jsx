import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import React from "react";
import './TreckingMap.css'

const DEFAULT_CENTER = [15.423064, 73.981389]

// const busIcon = L.divIcon({
//   className: 'bus-marker',

//   html: '<div class="bus-marker__pin"><span>BUS</span></div>',

//   iconSize: [58, 58],

//   iconAnchor: [29, 48]
// })

const busIcon = L.icon({
  iconUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",

  shadowUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",

  iconSize: [30, 45],
  iconAnchor: [15, 45]
});

const destinationIcon = L.divIcon({
  className: 'destination-marker',

  html: '<div class="destination-marker__pin"></div>',

  iconSize: [26, 26],

  iconAnchor: [13, 13]
})

export default function TrackingMap ({
  location,
  destination,
  routeGeoJson,
  followBus
}) {
  const mapContainerRef = useRef(null)

  const mapRef = useRef(null)

  const busMarkerRef = useRef(null)

  const destinationMarkerRef = useRef(null)

  const routeLayerRef = useRef(null)

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return

    const map = L.map(mapContainerRef.current, {
      zoomControl: false
    }).setView(DEFAULT_CENTER, 14)

    L.control
      .zoom({
        position: 'bottomright'
      })
      .addTo(map)

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,

      attribution: '&copy; OpenStreetMap'
    }).addTo(map)

    mapRef.current = map

    return () => {
      map.remove()

      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current

    if (!map || !location) return

    const latLng = [location.lat, location.lng]

    if (!busMarkerRef.current) {
      busMarkerRef.current = L.marker(latLng, {
        icon: busIcon
      }).addTo(map)

      map.setView(latLng, 16)
    } else {
      busMarkerRef.current.setLatLng(latLng)
    }

    if (followBus) {
      map.panTo(latLng, {
        animate: true
      })
    }
  }, [location, followBus])

  useEffect(() => {
    const map = mapRef.current

    if (!map) return

    if (!destination) {
      destinationMarkerRef.current?.remove()

      destinationMarkerRef.current = null

      return
    }

    const latLng = [destination.lat, destination.lng]

    if (!destinationMarkerRef.current) {
      destinationMarkerRef.current = L.marker(latLng, {
        icon: destinationIcon
      }).addTo(map)
    } else {
      destinationMarkerRef.current.setLatLng(latLng)
    }
  }, [destination])

  useEffect(() => {
    const map = mapRef.current

    if (!map) return

    routeLayerRef.current?.remove()

    routeLayerRef.current = null

    if (!routeGeoJson) return

    routeLayerRef.current = L.geoJSON(routeGeoJson, {
      style: {
        color: '#1d6fff',
        weight: 6,
        opacity: 0.9
      }
    }).addTo(map)
  }, [routeGeoJson])

  return (
    <div
      ref={mapContainerRef}
      style={{
        width: '100%',
        height: '100vh'
      }}
    />
  )
}
