import { useState } from "react";
import { MapPin, Navigation, Phone } from "lucide-react";
import { errorMessage } from "../api/client";
import { help } from "../api/endpoints";
import { useI18n } from "../i18n";
import { getCurrentLocation } from "../utils/location";
import { Spinner } from "./ui";

// Kisan Call Centre (Government of India): free from any mobile or landline, 6 AM–10 PM, all 7 days,
// answered in the farmer's language. Source: mkisan.gov.in / ICAR.
export const KCC_NUMBER = "1800-180-1551";

/** The nearest Krishi Vigyan Kendras / agriculture offices, for when the phone line is busy or closed. */
function NearestCentres() {
  const { t } = useI18n();
  const [state, setState] = useState({ status: "idle" }); // idle | loading | done | error
  const find = async () => {
    setState({ status: "loading" });
    const here = await getCurrentLocation({ fresh: true });
    try {
      const res = await help.nearby(here ? { lat: here.lat, lon: here.lon } : {});
      setState({ status: "done", res, usedSaved: !here });
    } catch (e) {
      setState({ status: "error", message: errorMessage(e) });
    }
  };
  if (state.status === "idle") {
    return (
      <button type="button" className="btn btn-small btn-ghost helpline-find" onClick={find}>
        <MapPin size={14} aria-hidden="true" /> {t("help.findNearest")}
      </button>
    );
  }
  if (state.status === "loading") return <Spinner label={t("help.finding")} size={16} />;
  if (state.status === "error") return <p className="field-msg">{state.message || t("help.locationOff")}</p>;
  const { res, usedSaved } = state;
  return (
    <div className="helpline-centres">
      {usedSaved && <p className="muted small">{t("help.usingSaved")}</p>}
      {res.centres.length > 0 ? (
        <ul>
          {res.centres.map((c) => (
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
              <a className="btn btn-small" href={c.directions_url} target="_blank" rel="noreferrer">
                <Navigation size={14} aria-hidden="true" /> {t("help.directions")}
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">{t("help.none")}</p>
      )}
      <a className="link-btn small" href={res.maps_search_url} target="_blank" rel="noreferrer">
        <MapPin size={12} aria-hidden="true" /> {t("help.searchMap")}
      </a>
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
