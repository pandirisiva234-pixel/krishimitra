import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import AppFooter from "../components/AppFooter";

describe("App footer", () => {
  it("shows quick links, the Kisan Call Centre number and the project line", () => {
    render(<MemoryRouter><AppFooter /></MemoryRouter>);
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /voice assistant/i })).toHaveAttribute("href", "/assistant");
    expect(screen.getByRole("link", { name: /1800-180-1551/ })).toHaveAttribute("href", "tel:18001801551");
    expect(screen.getAllByText(/Chanakya University/).length).toBeGreaterThan(0);
    expect(screen.getByText("Kalyani A N")).toBeInTheDocument();
    expect(screen.getByText("Ms. Bhuvana Y V")).toBeInTheDocument();
  });
});
