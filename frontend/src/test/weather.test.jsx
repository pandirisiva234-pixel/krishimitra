import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const current = vi.fn(() => Promise.resolve({ location_name: "BIAL 2 Wheeler Parking", temperature_c: 23, feels_like_c: 23, humidity_pct: 42, wind_speed_ms: 3.6, description: "overcast clouds", observed_at: new Date().toISOString() }));
vi.mock("../api/endpoints", () => ({
  weather: {
    current: (...a) => current(...a),
    forecast: vi.fn(() => Promise.resolve({ points: [], daily: [], advisories: [] })),
    geocode: vi.fn(() => Promise.resolve([{ name: "Anemadagu", state: "Karnataka", country: "IN", latitude: 13.2, longitude: 77.5 }])),
  },
}));
vi.mock("../context/AuthContext", () => ({ useAuth: () => ({ user: { latitude: null } }) }));
vi.mock("../utils/location", () => ({ getCurrentLocation: () => Promise.resolve({ lat: 13.19, lon: 77.7 }) }));
vi.mock("recharts", async () => {
  const Stub = ({ children }) => <div>{children}</div>;
  return { Bar: Stub, CartesianGrid: Stub, ComposedChart: Stub, Legend: Stub, Line: Stub, ResponsiveContainer: Stub, Tooltip: Stub, XAxis: Stub, YAxis: Stub };
});

import Weather from "../pages/Weather";

describe("Weather search", () => {
  it("switches to the searched village without a second click", async () => {
    render(<Weather />);
    await waitFor(() => expect(current).toHaveBeenCalledWith({ lat: 13.19, lon: 77.7 }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Anemadagu" } });
    fireEvent.submit(screen.getByRole("textbox").closest("form"));
    await waitFor(() => expect(current).toHaveBeenLastCalledWith({ lat: 13.2, lon: 77.5 }));
    expect(await screen.findAllByText(/Anemadagu/)).not.toHaveLength(0);
  });
});
