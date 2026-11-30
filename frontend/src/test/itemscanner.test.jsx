import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("../api/endpoints", () => ({
  assistant: {
    translate: vi.fn((text, lang) => Promise.resolve({ text: `[${lang}] ${text}` })),
    videos: vi.fn(() => Promise.resolve({ enabled: false, videos: [] })),
    fetchBlob: vi.fn(),
  },
  items: { identify: vi.fn() },
  meta: { languages: vi.fn(() => Promise.resolve([{ code: "te", name: "Telugu", native_name: "తెలుగు" }, { code: "en", name: "English", native_name: "English" }])) },
}));
vi.mock("../context/SpeechContext", () => ({ useSpeech: () => ({ isPlaying: () => false, play: vi.fn(), stop: vi.fn(), state: {} }) }));
vi.mock("../components/SpeechQueue", () => ({ default: () => null }));

import { ItemResult } from "../pages/ItemScanner";

const ITEM = {
  is_farm_item: true, product_name: "MAHY CLARET HYBRID TOMATO SEEDS", category: "Seed", confidence: "high",
  active_ingredient: null, used_for: "These are hybrid tomato seeds.", targets: "Tomato",
  how_to_use: "Sow the seeds in a nursery bed.", safety: "Store in a cool, dry place.",
  toxicity_colour: null, toxicity_meaning: null, label_readable: true,
  summary_english: "Hybrid tomato seeds.", summary: "హైబ్రిడ్ టమాటా విత్తనాలు.", language_code: "te",
};

describe("ItemResult", () => {
  it("translates the detail table into the farmer's language", async () => {
    render(<ItemResult item={ITEM} listenLanguage="te" onLanguage={() => {}} />);
    expect(await screen.findByText("[te] Sow the seeds in a nursery bed.")).toBeInTheDocument();
    expect(await screen.findByText("[te] Store in a cool, dry place.")).toBeInTheDocument();
    expect(await screen.findByText("[te] Seed")).toBeInTheDocument();
  });

  it("shows fixed confidence words and ignores chat-like translations of one word", async () => {
    const { assistant } = await import("../api/endpoints");
    assistant.translate.mockImplementation((text, lang) =>
      Promise.resolve({ text: text === "Seed" ? "నమస్కారం, నేను రైతులకు సహాయం చేయడానికి సిద్ధంగా ఉన్నాను. మీకు ఏ సలహా కావాలో అడగండి." : `[${lang}] ${text}` }));
    render(<ItemResult item={ITEM} listenLanguage="te" onLanguage={() => {}} />);
    expect(await screen.findByText("[te] Sow the seeds in a nursery bed.")).toBeInTheDocument();
    expect(screen.getByText(/ఎక్కువ/)).toBeInTheDocument();
    expect(screen.queryByText(/నమస్కారం/)).not.toBeInTheDocument();
    assistant.translate.mockImplementation((text, lang) => Promise.resolve({ text: `[${lang}] ${text}` }));
  });

  it("shows the Kisan Call Centre helpline with a call link", () => {
    render(<ItemResult item={ITEM} listenLanguage="en" onLanguage={() => {}} />);
    expect(screen.getByText("1800-180-1551")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /call/i })).toHaveAttribute("href", "tel:18001801551");
  });

  it("keeps English when the farmer's language is English", async () => {
    render(<ItemResult item={{ ...ITEM, language_code: "en", summary: ITEM.summary_english }} listenLanguage="en" onLanguage={() => {}} />);
    expect(screen.getByText("Sow the seeds in a nursery bed.")).toBeInTheDocument();
  });
});
