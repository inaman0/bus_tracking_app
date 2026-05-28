import React, { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { io } from "socket.io-client";
import {
  Bus,
  CircleDot,
  Crosshair,
  Eye,
  Navigation,
  Radio,
  Route,
  Share2,
  Square,
} from "lucide-react";

const API_URL =
  import.meta.env.VITE_API_URL || `http://${window.location.hostname}:5001`;
const DEFAULT_TRACKING_ID = "bus-101";
const DEFAULT_CENTER = [19.076, 72.8777];
const DEMO_SEGMENT_STEPS = 18;
const DEMO_UPDATE_MS = 500;
const DEMO_ROUTE = [
  [15.4248,73.9810],
[15.4249,73.9812],
[15.4250,73.9814],
[15.4251,73.9816],
[15.4252,73.9818],
[15.4253,73.9820],
[15.4254,73.9822],
[15.4255,73.9824],
[15.4256,73.9826],
[15.4257,73.9828]
];

const busIcon = L.divIcon({
  className: "bus-marker",
  html: '<div class="bus-marker__pin"><span>BUS</span></div>',
  iconSize: [58, 58],
  iconAnchor: [29, 48],
});

const destinationIcon = L.divIcon({
  className: "destination-marker",
  html: '<div class="destination-marker__pin"></div>',
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

function formatTime(value) {
  if (!value) return "Waiting";
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(value));
}

function formatDistance(meters) {
  if (!meters) return "0 km";
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatDuration(seconds) {
  if (!seconds) return "0 min";
  return `${Math.round(seconds / 60)} min`;
}

function formatCoordinate(value) {
  if (!value) return "-";
  return Number(value).toFixed(6);
}

function getDemoRoutePoint(step){

 const segmentCount=
 DEMO_ROUTE.length-1;

 const totalSteps=
 segmentCount*
 DEMO_SEGMENT_STEPS;

 const currentStep=
 step % totalSteps;

 const segmentIndex=
 Math.floor(
   currentStep /
   DEMO_SEGMENT_STEPS
 );

 const progress=
 (currentStep %
 DEMO_SEGMENT_STEPS)
 /
 DEMO_SEGMENT_STEPS;

 const [startLat,startLng]=
 DEMO_ROUTE[segmentIndex];

 const [endLat,endLng]=
 DEMO_ROUTE[
   Math.min(
    segmentIndex+1,
    DEMO_ROUTE.length-1
   )
 ];

 return{

   lat:
   startLat+
   (endLat-startLat)
   *progress,

   lng:
   startLng+
   (endLng-startLng)
   *progress,

   heading:48

 };

}

function useTrackingSocket(trackingId, onLocation) {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const socket = io(API_URL, {
      transports: ["websocket", "polling"],
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      socket.emit("join-tracking", { trackingId });
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("location-update", onLocation);

    return () => {
      socket.off("location-update", onLocation);
      socket.disconnect();
    };
  }, [trackingId, onLocation]);

  return { socketRef, connected };
}

function TrackingMap({ location, destination, routeGeoJson, followBus }) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const busMarkerRef = useRef(null);
  const destinationMarkerRef = useRef(null);
  const routeLayerRef = useRef(null);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      zoomControl: false,
    }).setView(DEFAULT_CENTER, 12);

    L.control.zoom({ position: "bottomright" }).addTo(map);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !location) return;

    const latLng = [location.lat, location.lng];
    if (!busMarkerRef.current) {
      busMarkerRef.current = L.marker(latLng, { icon: busIcon }).addTo(map);
      map.setView(latLng, 15);
    } else {
      busMarkerRef.current.setLatLng(latLng);
    }

    if (followBus) {
      map.panTo(latLng, { animate: true });
    }
  }, [followBus, location]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!destination) {
      destinationMarkerRef.current?.remove();
      destinationMarkerRef.current = null;
      return;
    }

    const latLng = [destination.lat, destination.lng];
    if (!destinationMarkerRef.current) {
      destinationMarkerRef.current = L.marker(latLng, {
        icon: destinationIcon,
      }).addTo(map);
    } else {
      destinationMarkerRef.current.setLatLng(latLng);
    }
  }, [destination]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    routeLayerRef.current?.remove();
    routeLayerRef.current = null;

    if (!routeGeoJson) return;

    routeLayerRef.current = L.geoJSON(routeGeoJson, {
      style: {
        color: "#1d6fff",
        weight: 6,
        opacity: 0.86,
      },
    }).addTo(map);

    const routeBounds = routeLayerRef.current.getBounds();
    // if (routeBounds.isValid()) {
    //   map.fitBounds(routeBounds.pad(0.18));
    // }
  }, [routeGeoJson]);

  return <div ref={mapContainerRef} className="map" />;
}

function App() {
  const [trackingId, setTrackingId] = useState(DEFAULT_TRACKING_ID);
  const [mode, setMode] = useState("viewer");
  const [location, setLocation] = useState(null);
  const [watching, setWatching] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);
  const [followBus, setFollowBus] = useState(true);
  const [destination, setDestination] = useState({
    lat: 19.1136,
    lng: 72.8697,
  });
  const [destinationDraft, setDestinationDraft] = useState("19.1136, 72.8697");
  const [route, setRoute] = useState(null);
  const [routeStatus, setRouteStatus] = useState("Set a destination to route");
  const watchIdRef = useRef(null);
  const demoIntervalRef = useRef(null);
  const demoStepRef = useRef(0);

  const handleLocation = useMemo(
    () => (nextLocation) => setLocation(nextLocation),
    [],
  );
  const { socketRef, connected } = useTrackingSocket(trackingId, handleLocation);

  useEffect(() => {
    if (!socketRef.current || !connected) return;
    socketRef.current.emit("join-tracking", { trackingId });
  }, [connected, socketRef, trackingId]);

  useEffect(() => {
    if (!location || !destination) return;

    const controller = new AbortController();
    const loadRoute = async () => {
      setRouteStatus("Finding OSRM route");
      const params = new URLSearchParams({
        fromLat: location.lat,
        fromLng: location.lng,
        toLat: destination.lat,
        toLng: destination.lng,
      });

      try {
        const response = await fetch(`${API_URL}/api/route?${params}`, {
          signal: controller.signal,
        });
        const data = await response.json();
        const firstRoute = data.routes?.[0];
        if (!response.ok || !firstRoute) {
          throw new Error(data.error || "No route found");
        }

        setRoute(firstRoute);
        setRouteStatus("Route ready");
      } catch (error) {
        if (error.name === "AbortError") return;
        setRoute(null);
        setRouteStatus(error.message);
      }
    };

    loadRoute();
    return () => controller.abort();
  }, [destination, location]);

  const startTracking = () => {
    stopDemoLoop();

    if (!navigator.geolocation) {
      setRouteStatus("Geolocation is not supported in this browser");
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const payload = {
          trackingId,
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          speed: position.coords.speed || 0,
          heading: position.coords.heading || 0,
          accuracy: position.coords.accuracy || 0,
        };

        setLocation(payload);
        socketRef.current?.emit("location-update", payload);
      },
      (error) => {
        setRouteStatus(error.message);
        setWatching(false);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 12000,
      },
    );

    watchIdRef.current = watchId;
    setWatching(true);
  };

  const stopTracking = () => {
    if (watchIdRef.current) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    socketRef.current?.emit("stop-tracking", { trackingId });
    setWatching(false);
  };

  const emitDemoLocation = () => {
    const step = demoStepRef.current;
    const demoPoint = getDemoRoutePoint(step);
    const nextStep = step + 1;
    const nextLocation = {
      trackingId,
      lat: demoPoint.lat,
      lng: demoPoint.lng,
      speed: 12 + (nextStep % 4) * 2,
      heading: demoPoint.heading,
      accuracy: 8,
    };

    demoStepRef.current = nextStep;
    setLocation(nextLocation);
    socketRef.current?.emit("location-update", nextLocation);
  };

  const startDemoLoop = () => {
    stopTracking();
    emitDemoLocation();
    demoIntervalRef.current = window.setInterval(
      emitDemoLocation,
      DEMO_UPDATE_MS,
    );
    setDemoRunning(true);
    setRouteStatus("Demo live updates running");
  };

  const stopDemoLoop = () => {
    if (demoIntervalRef.current) {
      window.clearInterval(demoIntervalRef.current);
      demoIntervalRef.current = null;
    }
    setDemoRunning(false);
  };

  useEffect(() => {
    return () => stopDemoLoop();
  }, []);

  const applyDestination = () => {
    const [lat, lng] = destinationDraft
      .split(",")
      .map((value) => Number(value.trim()));

    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      setRouteStatus("Use destination format: latitude, longitude");
      return;
    }

    setDestination({ lat, lng });
  };

  const viewerUrl = `${window.location.origin}?track=${encodeURIComponent(
    trackingId,
  )}`;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const track = params.get("track");
    if (track) setTrackingId(track);
  }, []);

  const routeGeoJson = route?.geometry || null;

  return (
    <main className="shell">
      <aside className="panel">
        <div className="brand">
          <div className="brand__icon">
            <Bus size={28} />
          </div>
          <div>
            <p>Live Fleet</p>
            <h1>Bus Tracking</h1>
          </div>
        </div>

        <div className="mode-toggle" aria-label="Choose tracking mode">
          <button
            className={mode === "viewer" ? "active" : ""}
            onClick={() => setMode("viewer")}
          >
            <Eye size={17} />
            Viewer
          </button>
          <button
            className={mode === "tracker" ? "active" : ""}
            onClick={() => setMode("tracker")}
          >
            <Radio size={17} />
            Tracker
          </button>
        </div>

        <label className="field">
          <span>Tracking ID</span>
          <input
            value={trackingId}
            onChange={(event) => setTrackingId(event.target.value)}
            placeholder="bus-101"
          />
        </label>

        <div className="actions">
          {mode === "tracker" ? (
            <>
              <button
                className="primary"
                onClick={watching ? stopTracking : startTracking}
              >
                {watching ? <Square size={18} /> : <Navigation size={18} />}
                {watching ? "Stop" : "Start GPS"}
              </button>
              <button
                className={demoRunning ? "active" : ""}
                onClick={demoRunning ? stopDemoLoop : startDemoLoop}
              >
                {demoRunning ? <Square size={18} /> : <Crosshair size={18} />}
                {demoRunning ? "Stop Demo" : "Demo Loop"}
              </button>
            </>
          ) : (
            <>
              <button
                className="primary"
                onClick={() => socketRef.current?.emit("join-tracking", { trackingId })}
              >
                <CircleDot size={18} />
                Watch
              </button>
              <button
                onClick={() => navigator.clipboard?.writeText(viewerUrl)}
                title="Copy share link"
              >
                <Share2 size={18} />
                Share
              </button>
            </>
          )}
        </div>

        <label className="field">
          <span>Destination</span>
          <input
            value={destinationDraft}
            onChange={(event) => setDestinationDraft(event.target.value)}
            placeholder="lat, lng"
          />
        </label>
        <button className="full" onClick={applyDestination}>
          <Route size={18} />
          Route with OSRM
        </button>

        <div className="stats">
          <div>
            <span>Socket</span>
            <strong className={connected ? "ok" : "warn"}>
              {connected ? "Connected" : "Offline"}
            </strong>
          </div>
          <div>
            <span>Last update</span>
            <strong>{formatTime(location?.updatedAt)}</strong>
          </div>
          <div>
            <span>Accuracy</span>
            <strong>{Math.round(location?.accuracy || 0)} m</strong>
          </div>
          <div>
            <span>Latitude</span>
            <strong>{formatCoordinate(location?.lat)}</strong>
          </div>
          <div>
            <span>Longitude</span>
            <strong>{formatCoordinate(location?.lng)}</strong>
          </div>
          <div>
            <span>Route</span>
            <strong>{routeStatus}</strong>
          </div>
          <div>
            <span>Distance</span>
            <strong>{formatDistance(route?.distance)}</strong>
          </div>
          <div>
            <span>ETA</span>
            <strong>{formatDuration(route?.duration)}</strong>
          </div>
        </div>
      </aside>

      <section className="map-stage">
        <TrackingMap
          location={location}
          destination={destination}
          routeGeoJson={routeGeoJson}
          followBus={followBus}
        />
        <div className="map-tools">
          <button
            className={followBus ? "active" : ""}
            onClick={() => setFollowBus((value) => !value)}
            title="Follow bus"
          >
            <Crosshair size={18} />
          </button>
        </div>
      </section>
    </main>
  );
}

export default App;
