import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const ask = vi.fn(() => Promise.resolve({
  query_id: 1, response_id: 1, conversation_id: 5, question: "brown spots on tomato leaves",
  answer: "Early blight: remove infected leaves.", answer_english: "Early blight: remove infected leaves.",
  language_code: "en", intent: "pest_disease", sources: [],
}));
vi.mock("../api/endpoints", () => ({
  assistant: {
    ask: (...a) => ask(...a), transcribe: vi.fn(), feedback: vi.fn(), fetchBlob: vi.fn(),
    translate: vi.fn((text) => Promise.resolve({ text })),
    videos: vi.fn(() => Promise.resolve({ enabled: false, videos: [] })),
  },
  conversations: { get: vi.fn() },
  help: { nearby: vi.fn(() => Promise.resolve({ centres: [{ name: "KVK Hadonahalli", latitude: 13.3, longitude: 77.6,
    distance_km: 12.4, address: null, phone: null, directions_url: "https://www.google.com/maps/dir/?api=1&destination=13.3,77.6" }],
    search_ok: true, maps_search_url: "https://www.google.com/maps/search/x" })) },
  weather: { geocode: vi.fn(() => Promise.resolve([{ name: "Srikakulam", state: "Andhra Pradesh", latitude: 18.3, longitude: 83.9 }])) },
  meta: { languages: vi.fn(() => Promise.resolve([{ code: "en", name: "English", native_name: "English" }])) },
}));
vi.mock("../context/SpeechContext", () => ({ useSpeech: () => ({ isPlaying: () => false, play: vi.fn(), stop: vi.fn(), state: {} }) }));
vi.mock("../context/ToastContext", () => ({ useToast: () => ({ error: vi.fn(), success: vi.fn() }) }));
vi.mock("../components/SpeechQueue", () => ({ default: () => null }));
vi.mock("../components/NearbyMap", () => ({ default: ({ centres }) => <div data-testid="map">{centres.length} on map</div> }));
vi.mock("../utils/location", () => ({ getCurrentLocation: () => Promise.resolve({ lat: 13.2, lon: 77.7 }) }));

import DescribeProblem from "../components/DescribeProblem";

describe("Disease page: describe the problem", () => {
  it("asks the assistant from typed symptoms and shows the answer with the nearest help centre", async () => {
    render(<DescribeProblem />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "brown spots on tomato leaves" } });
    fireEvent.click(screen.getByRole("button", { name: /ask/i }));
    expect(await screen.findByText(/Early blight: remove infected leaves/)).toBeInTheDocument();
    expect(ask).toHaveBeenCalledWith(expect.objectContaining({ text: "brown spots on tomato leaves", input_mode: "text" }));
    fireEvent.click(screen.getByRole("button", { name: /nearest help centre/i }));
    expect(await screen.findByRole("link", { name: /google maps/i })).toBeInTheDocument();
    expect(await screen.findByText("KVK Hadonahalli")).toBeInTheDocument();
    expect(screen.getByText(/12.4 km away/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /directions/i })).toHaveAttribute("href", expect.stringContaining("destination=13.3,77.6"));
  });
});

describe("Nearest help centre: wrong place", () => {
  it("searches around a typed village when the laptop guessed the wrong city", async () => {
    const { help } = await import("../api/endpoints");
    const HelpLine = (await import("../components/HelpLine")).default;
    render(<HelpLine />);
    fireEvent.click(screen.getByRole("button", { name: /nearest help centre/i }));
    fireEvent.change(await screen.findByLabelText(/wrong place/i), { target: { value: "Srikakulam" } });
    fireEvent.click(screen.getByRole("button", { name: /search/i }));
    expect(await screen.findByText(/Srikakulam, Andhra Pradesh/)).toBeInTheDocument();
    await waitFor(() => expect(help.nearby).toHaveBeenLastCalledWith({ lat: 18.3, lon: 83.9 }));
    const link = await screen.findByRole("link", { name: /directions/i });
    expect(link).toHaveAttribute("href", expect.stringContaining("origin=18.30000,83.90000"));
  });
});

describe("Nearest help centre: map and See more", () => {
  it("shows 4 centres on the map and in the list, then more after See more", async () => {
    const { help } = await import("../api/endpoints");
    const many = Array.from({ length: 6 }, (_, i) => ({ name: `Centre ${i + 1}`, latitude: 13 + i / 100, longitude: 77.6,
      distance_km: 2 + i, address: null, phone: null, directions_url: `https://www.google.com/maps/dir/?api=1&destination=${13 + i / 100},77.6` }));
    help.nearby.mockResolvedValueOnce({ centres: many, search_ok: true, maps_search_url: "https://www.google.com/maps/search/x" });
    const HelpLine = (await import("../components/HelpLine")).default;
    render(<HelpLine />);
    fireEvent.click(screen.getByRole("button", { name: /nearest help centre/i }));
    expect(await screen.findByText("Centre 4")).toBeInTheDocument();
    expect(screen.queryByText("Centre 5")).not.toBeInTheDocument();
    expect(await screen.findByTestId("map")).toHaveTextContent("4 on map");
    expect(screen.getByText("5 km away")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /see 2 more/i }));
    expect(await screen.findByText("Centre 6")).toBeInTheDocument();
    expect(screen.getByTestId("map")).toHaveTextContent("6 on map");
    expect(screen.queryByRole("button", { name: /see .* more/i })).not.toBeInTheDocument();
  });
});

describe("Nearest help centre: no open map data", () => {
  it("shows Google's map of nearby KVKs inside the app", async () => {
    const { help } = await import("../api/endpoints");
    help.nearby.mockResolvedValueOnce({ centres: [], search_ok: false, maps_search_url: "https://www.google.com/maps/search/x" });
    const HelpLine = (await import("../components/HelpLine")).default;
    const { container } = render(<HelpLine />);
    fireEvent.click(screen.getByRole("button", { name: /nearest help centre/i }));
    await waitFor(() => expect(container.querySelector("iframe.nearby-google")).not.toBeNull());
    expect(container.querySelector("iframe").getAttribute("src")).toContain("Krishi%20Vigyan%20Kendra+near+13.2000,77.7000");
  });
});
