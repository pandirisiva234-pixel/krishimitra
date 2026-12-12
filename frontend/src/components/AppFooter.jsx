import { Link } from "react-router-dom";
import { GraduationCap, Mail, MapPin, Phone, UserRound } from "lucide-react";
import Logo from "./Logo";
import { KCC_NUMBER } from "./HelpLine";
import { useI18n } from "../i18n";
import "./AppFooter.css";

const TEAM = [
  { name: "Pandiri Sivaramakrishna", reg: "25PG00195", email: "sivaramakrishnap.mca25@chanakyauniversity.edu.in" },
  { name: "Kalyani A N", reg: "25PG00154", email: "kalyanian.mca25@chanakyauniversity.edu.in" },
];
const GITHUB = "https://github.com/pandirisiva234-pixel/krishimitra";

function GitHubIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.7 5.38-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  );
}

/** Footer under every page: project, team and guide, quick links, help line and data sources. */
export default function AppFooter({ isAdmin = false }) {
  const { t } = useI18n();
  const year = new Date().getFullYear();
  const links = isAdmin
    ? [
        ["/admin", t("nav.admin")],
        ["/admin/users", t("nav.users")],
        ["/admin/documents", t("nav.documents")],
        ["/knowledge", t("nav.knowledge")],
      ]
    : [
        ["/assistant", t("nav.assistant")],
        ["/disease", t("nav.disease")],
        ["/items", t("nav.items")],
        ["/weather", t("nav.weather")],
        ["/knowledge", t("nav.knowledge")],
        ["/history", t("nav.history")],
      ];

  return (
    <footer className="km-footer">
      <div className="km-footer-cta">
        <div className="km-footer-inner km-footer-cta-row">
          <span>
            <Phone size={16} aria-hidden="true" /> {t("help.title")} {t("help.kcc")}
          </span>
          <a className="km-footer-cta-btn" href={`tel:${KCC_NUMBER.replace(/-/g, "")}`}>
            <bdi dir="ltr">{KCC_NUMBER}</bdi>
          </a>
        </div>
      </div>

      <div className="km-footer-inner km-footer-grid">
        <section className="km-footer-brand">
          <Logo size={44} tagline={null} tone="light" />
          <p>{t("footer.tagline")}</p>
          <p className="km-footer-address">
            <MapPin size={15} aria-hidden="true" />
            <span>
              {t("footer.project")}
              <br />
              NH-648, Haraluru–Polanahalli, Devanahalli, Bengaluru – 562165
            </span>
          </p>
          <a className="km-footer-social" href={GITHUB} target="_blank" rel="noreferrer">
            <GitHubIcon /> {t("footer.code")}
          </a>
        </section>

        <section>
          <h2>{t("footer.team")}</h2>
          <ul className="km-footer-people">
            {TEAM.map((m) => (
              <li key={m.reg}>
                <UserRound size={16} aria-hidden="true" />
                <div>
                  <strong>{m.name}</strong>
                  <span>{m.reg}</span>
                  <a href={`mailto:${m.email}`}>
                    <Mail size={12} aria-hidden="true" /> {m.email}
                  </a>
                </div>
              </li>
            ))}
            <li>
              <GraduationCap size={16} aria-hidden="true" />
              <div>
                <span className="km-footer-label">{t("footer.guideLabel")}</span>
                <strong>Ms. Bhuvana Y V</strong>
                <span>{t("footer.designation")}</span>
              </div>
            </li>
          </ul>
        </section>

        <nav aria-label={t("footer.links")}>
          <h2>{t("footer.links")}</h2>
          <ul className="km-footer-links">
            {links.map(([to, label]) => (
              <li key={to}>
                <Link to={to}>{label}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <section>
          <h2>{t("footer.sources")}</h2>
          <p>{t("footer.sourcesText")}</p>
          <h2 className="km-footer-h2-gap">{t("footer.help")}</h2>
          <p>{t("help.hours")}</p>
        </section>
      </div>

      <div className="km-footer-bottom">
        <div className="km-footer-inner km-footer-bottom-row">
          <span>© {year} KrishiMitra · Chanakya University</span>
          <span>{t("footer.disclaimer")}</span>
        </div>
      </div>
    </footer>
  );
}
