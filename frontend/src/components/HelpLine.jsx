import { Phone } from "lucide-react";
import { useI18n } from "../i18n";

// Kisan Call Centre (Government of India): free from any mobile or landline, 6 AM–10 PM, all 7 days,
// answered in the farmer's language. Source: mkisan.gov.in / ICAR.
export const KCC_NUMBER = "1800-180-1551";

/** Small "Need more help?" box shown under answers, disease results and item scan results. */
export default function HelpLine({ compact = false }) {
  const { t } = useI18n();
  return (
    <aside className={`helpline${compact ? " helpline-compact" : ""}`} aria-label={t("help.title")}>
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
    </aside>
  );
}
