import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

const API_URL =
    import.meta.env.VITE_API_URL ||
    `http://${window.location.hostname}:5001`;

export default function useTrackingSocket(
    trackingId,
    role,
    onLocation
) {
    const socketRef = useRef(null);
    const [connected, setConnected] = useState(false);

    useEffect(() => {
        const socket = io(API_URL);

        socketRef.current = socket;

        socket.on("connect", () => {
            setConnected(true);

            if (role === "tracker") {
                socket.emit("join-tracker", {
                    trackingId,
                });
            } else {
                socket.emit("join-viewer", {
                    trackingId,
                });
            }
        });

        socket.on(
            "location-update",
            onLocation
        );

        socket.on(
            "disconnect",
            () => setConnected(false)
        );

        return () => {
            socket.disconnect();
        };
    }, [trackingId, role]);

    return {
        socketRef,
        connected,
    };
}