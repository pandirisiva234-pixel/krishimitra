import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("../api/endpoints", () => ({
  assistant: {
    translate: vi.fn((text, lang) => Promise.resolve({ text: `[${lang}] ${text}` })),
    videos: vi.fn(() => Promise.resolve({ enabled: false, videos: [] })),
  },
  conversations: {},
  meta: { languages: vi.fn(() => Promise.resolve([
    { code: "te", name: "Telugu", native_name: "తెలుగు" },
    { code: "kn", name: "Kannada", native_name: "ಕನ್ನಡ" },
    { code: "en", name: "English", native_name: "English" },
  ])) },
}));
vi.mock("../components/SpeechQueue", () => ({ default: ({ languageCode }) => <span data-testid="voice">{languageCode}</span> }));
vi.mock("../components/SourceList", () => ({ default: () => null }));

import { Message } from "../pages/VoiceAssistant";

const M = { query_id: 7, response_id: 9, question: "వరిలో అగ్గి తెగులు", answer: "తెలుగు సమాధానం", answer_english: "Rice blast answer",
  language_code: "te", intent: "pest_disease", grounded: true, sources: [] };

describe("answer language switch", () => {
  it("shows the answer in another language after it arrives, with voice in that language", async () => {
    render(<Message m={M} onFeedback={() => {}} conversationLanguage="te" />);
    expect(screen.getByText("తెలుగు సమాధానం")).toBeInTheDocument();
    const select = await screen.findByRole("combobox");
    await screen.findByRole("option", { name: /ಕನ್ನಡ/ });
    await userEvent.selectOptions(select, "kn");
    expect(await screen.findByText("[kn] Rice blast answer")).toBeInTheDocument();
    expect(screen.getByTestId("voice")).toHaveTextContent("kn");
    await userEvent.selectOptions(select, "en");
    expect(await screen.findByText("Rice blast answer")).toBeInTheDocument();
  });
});
