import { lazy, Suspense, useState } from "react";
import { MapPin, Navigation, Phone } from "lucide-react";
import { help, weather } from "../api/endpoints";
import { useI18n } from "../i18n";
import { getCurrentLocation } from "../utils/location";
import { Spinner } from "./ui";

// Leaflet is loaded only when a farmer opens the nearby centres
const NearbyMap = lazy(() => import("./NearbyMap"));
const PAGE = 4; // centres shown at first and added by each "See more"

// Kisan Call Centre (Government of India): free from any mobile or landline, 6 AM–10 PM, all 7 days,
// answered in the farmer's language. Source: mkisan.gov.in / ICAR.
export const KCC_NUMBER = "1800-180-1551";

const mapsSearch = (here) =>
  `https://www.google.com/maps/search/Krishi+Vigyan+Kendra${here ? `/@${here.lat.toFixed(4)},${here.lon.toFixed(4)},11z` : "+near+me"}`;

// Google Maps search for KVKs around the farmer, shown inside the app
const googleEmbed = (here) =>
  `https://maps.google.com/maps?q=${encodeURIComponent("Krishi Vigyan Kendra")}${
    here ? `+near+${here.lat.toFixed(4)},${here.lon.toFixed(4)}` : ""
  }&z=10&output=embed`;

// Start the route from the place we searched around, not from Google's saved "Home"
const withOrigin = (url, here) =>
  here ? `${url}&origin=${here.lat.toFixed(5)},${here.lon.toFixed(5)}` : url;

/**
 * The nearest Krishi Vigyan Kendras / agriculture offices, for when the phone line is busy or closed.
 * The Google Maps button appears at once; the list with distances fills in when the map search answers.
 */
function NearestCentres() {
  const { t } = useI18n();
  const [state, setState] = useState({ status: "idle" }); // idle | locating | searching | done
  const [place, setPlace] = useState("");
  const [placeError, setPlaceError] = useState("");
  const [shown, setShown] = useState(PAGE);
  const find = async (chosen = null) => {
    if (!chosen) setState({ status: "locating" });
    setShown(PAGE);
    // a recent position is fine for finding an office, and much faster than a fresh GPS fix.
    // A laptop has no GPS and may guess the wrong city, so the farmer can type a village instead.
    let here = chosen;
    if (!here) {
      here = await getCurrentLocation({ fresh: false, timeoutMs: 4000 });
      // no position yet, or only a rough city-level guess: ask for real GPS / Wi-Fi positioning
      if (!here || (here.accuracy && here.accuracy > 5000)) {
        here = (await getCurrentLocation({ fresh: true, highAccuracy: true, timeoutMs: 8000 })) || here;
      }
    }
    setState((prev) => ({ ...prev, status: "searching", here, mapsUrl: mapsSearch(here), centres: prev.centres || [] }));
    try {
      const res = await help.nearby(here ? { lat: here.lat, lon: here.lon } : {});
      setState({ status: "done", here, mapsUrl: res.maps_search_url || mapsSearch(here), centres: res.centres || [] });
    } catch {
      setState({ status: "done", here, mapsUrl: mapsSearch(here), centres: [] });
    }
  };
  const searchPlace = async (e) => {
    e.preventDefault();
    if (!place.trim()) return;
    setPlaceError("");
    try {
      const found = await weather.geocode(place.trim());
      if (!found.length) return setPlaceError(t("weather.noPlace"));
      const r = found[0];
      find({ lat: r.latitude, lon: r.longitude, name: [r.name, r.state].filter(Boolean).join(", ") });
    } catch {
      setPlaceError(t("weather.noPlace"));
    }
  };
  if (state.status === "idle") {
    return (
      <button type="button" className="btn btn-small btn-ghost helpline-find" onClick={() => find()}>
        <MapPin size={14} aria-hidden="true" /> {t("help.findNearest")}
      </button>
    );
  }
  if (state.status === "locating") return <Spinner label={t("help.finding")} size={16} />;
  return (
    <div className="helpline-centres">
      <form className="helpline-place-form" onSubmit={searchPlace}>
        <label className="muted small" htmlFor="help-place">{t("help.wrongPlace")}</label>
        <div className="helpline-place-row">
          <input id="help-place" className="input helpline-place-input" value={place} placeholder={t("help.placePlaceholder")}
            onChange={(e) => setPlace(e.target.value)} />
          <button type="submit" className="btn btn-small">{t("common.search")}</button>
          <a className="btn btn-small btn-primary helpline-maps" href={state.mapsUrl} target="_blank" rel="noreferrer">
            <MapPin size={14} aria-hidden="true" /> {t("help.searchMap")}
          </a>
        </div>
        {placeError && <p className="field-msg">{placeError}</p>}
      </form>
      {state.here?.name ? (
        <p className="small helpline-place"><MapPin size={12} aria-hidden="true" /> {state.here.name}</p>
      ) : !state.here ? (
        <p className="muted small">{t("help.usingSaved")}</p>
      ) : state.here.accuracy > 5000 ? (
        <p className="small helpline-approx">{t("help.approx", { km: Math.round(state.here.accuracy / 1000) })}</p>
      ) : (
        <p className="muted small">{t("help.gpsUsed")}</p>
      )}
      {state.status === "searching" && <Spinner label={t("help.finding")} size={14} />}
      {state.status === "done" && state.centres.length > 0 && (
        <Suspense fallback={<Spinner size={14} />}>
          <NearbyMap origin={state.here} centres={state.centres.slice(0, shown)} youLabel={t("help.you")} />
        </Suspense>
      )}
      {state.status === "done" && state.centres.length === 0 && (
        // No centre in the open map data: show Google's own map of nearby KVKs inside the app (no key needed)
        <iframe
          className="nearby-map nearby-google"
          title={t("help.findNearest")}
          src={googleEmbed(state.here)}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      )}
      {state.status === "done" && state.centres.length > 0 && (
        <>
          <ol className="helpline-list">
            {state.centres.slice(0, shown).map((c, i) => (
              <li key={`${c.latitude},${c.longitude}`}>
                <span className="helpline-num" aria-hidden="true">{i + 1}</span>
                <div>
                  <strong>{c.name}</strong>
                  <span className="helpline-distance">
                    <MapPin size={12} aria-hidden="true" /> {t("help.kmAway", { km: c.distance_km })}
                  </span>
                  {c.address && <span className="muted small">{c.address}</span>}
                  {c.phone && (
                    <a className="small helpline-phone" href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}>
                      <Phone size={12} aria-hidden="true" /> {c.phone}
                    </a>
                  )}
                </div>
                <a className="btn btn-small" href={withOrigin(c.directions_url, state.here)} target="_blank" rel="noreferrer">
                  <Navigation size={14} aria-hidden="true" /> {t("help.directions")}
                </a>
              </li>
            ))}
          </ol>
          {state.centres.length > shown && (
            <button type="button" className="btn btn-small btn-ghost helpline-more" onClick={() => setShown((n) => n + PAGE)}>
              {t("help.seeMore", { n: Math.min(PAGE, state.centres.length - shown) })}
            </button>
          )}
        </>
      )}
    </div>
  );
}

/** Small "Need more help?" box shown under answers, disease results and item scan results. */
export default function HelpLine({ compact = false }) {
  const { t } = useI18n();
  return (
    <aside className={`helpline${compact ? " helpline-compact" : ""}`} aria-label={t("help.title")}>
      <div className="helpline-main">
        <span className="helpline-icon" aria-hidden="true">
          <Phone size={16} />
        </span>
        <div className="helpline-text">
          <strong>{t("help.title")}</strong>{" "}
          <span>
            {t("help.kcc")}: <bdi dir="ltr" className="helpline-number">{KCC_NUMBER}</bdi>
          </span>
          <span className="muted small helpline-hours">
            {t("help.hours")} · {t("help.kvk")}
          </span>
        </div>
        <a className="btn btn-small helpline-call" href={`tel:${KCC_NUMBER.replace(/-/g, "")}`}>
          <Phone size={14} aria-hidden="true" /> {t("help.call")}
        </a>
      </div>
      <NearestCentres />
    </aside>
  );
}
