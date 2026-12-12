// "Install app" button. The browser (Chrome/Edge on Android and desktop) tells us when the site can be installed;
// we keep that event and show a button only then. On iPhone the user uses Share > Add to Home Screen instead.
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { useI18n } from "../i18n";

export default function InstallApp() {
  const { t } = useI18n();
  const [promptEvent, setPromptEvent] = useState(null);

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault();
      setPromptEvent(e);
    };
    const onInstalled = () => setPromptEvent(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!promptEvent) return null;
  const install = async () => {
    promptEvent.prompt();
    try {
      await promptEvent.userChoice;
    } finally {
      setPromptEvent(null);
    }
  };
  return (
    <button type="button" className="btn btn-small install-btn" onClick={install} title={t("pwa.installHint")}>
      <Download size={16} aria-hidden /> {t("pwa.install")}
    </button>
  );
}
