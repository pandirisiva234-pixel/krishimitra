import { useState } from "react";
import { MapPin, Navigation, Phone } from "lucide-react";
import { help, weather } from "../api/endpoints";
import { useI18n } from "../i18n";
import { getCurrentLocation } from "../utils/location";
import { Spinner } from "./ui";

// Kisan Call Centre (Government of India): free from any mobile or landline, 6 AM–10 PM, all 7 days,
// answered in the farmer's language. Source: mkisan.gov.in / ICAR.
export const KCC_NUMBER = "1800-180-1551";

const mapsSearch = (here) =>
  `https://www.google.com/maps/search/Krishi+Vigyan+Kendra${here ? `/@${here.lat.toFixed(4)},${here.lon.toFixed(4)},11z` : "+near+me"}`;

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
  const find = async (chosen = null) => {
    setState({ status: "locating" });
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
    setState({ status: "searching", here, mapsUrl: mapsSearch(here) });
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
      <a className="btn btn-small btn-primary helpline-maps" href={state.mapsUrl} target="_blank" rel="noreferrer">
        <MapPin size={14} aria-hidden="true" /> {t("help.searchMap")}
      </a>
      {state.here?.name ? (
        <p className="small helpline-place"><MapPin size={12} aria-hidden="true" /> {state.here.name}</p>
      ) : !state.here ? (
        <p className="muted small">{t("help.usingSaved")}</p>
      ) : state.here.accuracy > 5000 ? (
        <p className="small helpline-approx">{t("help.approx", { km: Math.round(state.here.accuracy / 1000) })}</p>
      ) : (
        <p className="muted small">{t("help.gpsUsed")}</p>
      )}
      <form className="helpline-place-form" onSubmit={searchPlace}>
        <label className="muted small" htmlFor="help-place">{t("help.wrongPlace")}</label>
        <div className="helpline-place-row">
          <input id="help-place" className="input helpline-place-input" value={place} placeholder={t("help.placePlaceholder")}
            onChange={(e) => setPlace(e.target.value)} />
          <button type="submit" className="btn btn-small">{t("common.search")}</button>
        </div>
        {placeError && <p className="field-msg">{placeError}</p>}
      </form>
      {state.status === "searching" && <Spinner label={t("help.finding")} size={14} />}
      {state.status === "done" && state.centres.length > 0 && (
        <ul>
          {state.centres.map((c) => (
            <li key={`${c.latitude},${c.longitude}`}>
              <div>
                <strong>{c.name}</strong>
                <span className="muted small">
                  {" "}· {t("help.kmAway", { km: c.distance_km })}
                  {c.address ? ` · ${c.address}` : ""}
                </span>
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
        </ul>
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
