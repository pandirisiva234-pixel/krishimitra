import { useEffect, useState } from "react";
import { MessageSquare, Mic, Send, Square } from "lucide-react";
import { errorMessage } from "../api/client";
import { assistant } from "../api/endpoints";
import LanguageSelect from "./LanguageSelect";
import { Card, Spinner } from "./ui";
import { useToast } from "../context/ToastContext";
import useRecorder from "../hooks/useRecorder";
import { useI18n } from "../i18n";
import { Message } from "../pages/VoiceAssistant";

/**
 * Disease page without a photo: the farmer types or speaks the symptoms ("brown spots on tomato leaves")
 * and gets the same grounded answer as the voice assistant, with voice, language switch, videos and helpline.
 */
export default function DescribeProblem() {
  const { t, tm, lang: uiLang } = useI18n();
  const toast = useToast();
  const recorder = useRecorder();
  const [language, setLanguage] = useState(uiLang || "en");
  const [text, setText] = useState("");
  const [audioId, setAudioId] = useState(null);
  const [stage, setStage] = useState(null); // transcribing | thinking
  const [conversationId, setConversationId] = useState(null);
  const [answers, setAnswers] = useState([]);
  const recording = recorder.state === "recording";

  useEffect(() => {
    if (!answers.length) setLanguage(uiLang);
  }, [uiLang]); // eslint-disable-line react-hooks/exhaustive-deps

  // When a recording finishes, turn it into text the farmer can check before asking
  useEffect(() => {
    if (recorder.state !== "done" || !recorder.result) return;
    const { blob, filename } = recorder.result;
    setStage("transcribing");
    assistant
      .transcribe(blob, filename, language)
      .then((res) => {
        setText(res.text);
        setAudioId(res.audio_id);
        setLanguage(res.language_code);
      })
      .catch((e) => toast.error(errorMessage(e)))
      .finally(() => {
        setStage(null);
        recorder.reset();
      });
  }, [recorder.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const ask = async () => {
    if (!text.trim()) return;
    setStage("thinking");
    try {
      const res = await assistant.ask({
        text: text.trim(),
        language_code: language || null,
        conversation_id: conversationId,
        input_mode: audioId ? "voice" : "text",
        audio_id: audioId,
        speak: false,
      });
      setConversationId(res.conversation_id);
      setAnswers((prev) => [
        { ...res, input_mode: audioId ? "voice" : "text", fresh: true, feedback: false, auto_speak: true },
        ...prev.map((p) => ({ ...p, fresh: false })),
      ]);
      setText("");
      setAudioId(null);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setStage(null);
    }
  };

  const feedback = async (m, helpful) => {
    try {
      await assistant.feedback({ response_id: m.response_id, is_helpful: helpful });
    } catch (e) {
      if (e.response?.status !== 409) return toast.error(errorMessage(e));
    }
    setAnswers((prev) => prev.map((p) => (p.response_id === m.response_id ? { ...p, feedback: true } : p)));
  };

  return (
    <Card title={t("disease.describeTitle")} icon={MessageSquare} className="mt">
      <p className="muted small">{t("disease.describeHint")}</p>
      <div className="composer">
        <div className="composer-row">
          <div className="field-inline">
            <label htmlFor="describe-lang">{t("assistant.answerIn")}</label>
            <LanguageSelect id="describe-lang" value={language} onChange={setLanguage} />
          </div>
        </div>
        <div className="composer-input">
          <button
            type="button"
            className={`mic-btn ${recording ? "recording" : ""}`}
            onClick={recording ? recorder.stop : recorder.start}
            disabled={stage !== null}
            aria-label={recording ? t("assistant.stopRec") : t("assistant.startRec")}
            style={{ "--level": recorder.level }}
          >
            {recording ? <Square size={22} /> : <Mic size={24} />}
          </button>
          <textarea
            className="input composer-text"
            rows={2}
            aria-label={t("disease.describeTitle")}
            value={recording ? "" : text}
            placeholder={
              recording
                ? `${t("assistant.listening")} ${recorder.seconds}s / ${recorder.maxSeconds}s`
                : stage === "transcribing"
                  ? t("assistant.converting")
                  : t("disease.describePlaceholder")
            }
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                ask();
              }
            }}
            disabled={recording || stage !== null}
          />
          <button className="btn btn-primary" onClick={ask} disabled={!text.trim() || stage !== null}>
            <Send size={18} /> {t("assistant.ask")}
          </button>
        </div>
        {recorder.error && <p className="field-msg">{tm(recorder.error)}</p>}
      </div>
      {stage === "thinking" && (
        <div className="bubble bubble-bot">
          <Spinner label={t("assistant.finding")} />
        </div>
      )}
      <div className="chat-log describe-answers">
        {answers.map((m) => (
          <Message key={m.query_id} m={m} onFeedback={feedback} conversationLanguage={language} />
        ))}
      </div>
    </Card>
  );
}
