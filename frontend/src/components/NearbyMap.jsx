import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

/**
 * A small OpenStreetMap map: the farmer ("You") and the numbered help centres shown in the list.
 * Numbers on the map match the numbers in the list, so the farmer can see which one is where.
 */
export default function NearbyMap({ origin, centres, youLabel = "You" }) {
  const box = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);

  useEffect(() => {
    if (!box.current || map.current) return undefined;
    map.current = L.map(box.current, { scrollWheelZoom: false, attributionControl: true });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    if (!map.current || !layer.current) return;
    layer.current.clearLayers();
    const points = [];
    if (origin) {
      const p = [origin.lat, origin.lon];
      points.push(p);
      L.circleMarker(p, { radius: 9, color: "#ffffff", weight: 3, fillColor: "#2563eb", fillOpacity: 1 })
        .bindTooltip(youLabel, { permanent: true, direction: "top", offset: [0, -8], className: "nearby-you" })
        .addTo(layer.current);
    }
    centres.forEach((c, i) => {
      const p = [c.latitude, c.longitude];
      points.push(p);
      const icon = L.divIcon({ className: "nearby-pin", html: `<span>${i + 1}</span>`, iconSize: [28, 28], iconAnchor: [14, 14] });
      L.marker(p, { icon, title: c.name, alt: c.name })
        .bindPopup(`<strong>${escapeHtml(c.name)}</strong><br>${c.distance_km} km`)
        .addTo(layer.current);
    });
    if (points.length === 1) map.current.setView(points[0], 11);
    else if (points.length > 1) map.current.fitBounds(points, { padding: [30, 30], maxZoom: 13 });
    setTimeout(() => map.current?.invalidateSize(), 50);
  }, [origin, centres, youLabel]);

  return <div ref={box} className="nearby-map" role="img" aria-label={`Map of ${centres.length} nearby help centres`} />;
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}
