import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ToastProvider } from "./components/ui";
import { AccessibilityProvider } from "./context/AccessibilityContext";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { AppContent } from "./App";

function renderAt(route: string) {
  return render(
    <ThemeProvider>
      <AccessibilityProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={[route]}>
            <AuthProvider>
              <AppContent />
            </AuthProvider>
          </MemoryRouter>
        </ToastProvider>
      </AccessibilityProvider>
    </ThemeProvider>
  );
}

describe("App routes & design system", () => {
  it("renders Landing with interactive demo, judge demo button, and API Connected", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          status: "ok",
          service: "KamaiSetu API",
          version: "0.1.0",
          environment: "development",
          timestamp: "2026-12-16T00:00:00Z",
        }),
      })
    );

    renderAt("/");
    expect(screen.getAllByText(/Har Kamai Ka Asli Hisaab/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Launch Judge Demo Account/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("API Connected")).toBeInTheDocument();
    });

    vi.unstubAllGlobals();
  });

  it("redirects unauthenticated /profile to /login", async () => {
    renderAt("/profile");
    await waitFor(() => {
      expect(screen.getByText("Rider Login")).toBeInTheDocument();
    });
  });

  it("renders every core module route cleanly", async () => {
    const routes: Array<[string, string]> = [
      ["/onboarding", "Vehicle & Shift Setup"],
      ["/dashboard", "Rider Profit Meter"],
      ["/earnings", "Upload Payout Screenshot (OCR)"],
      ["/expenses", "Log Expense"],
      ["/order-check", "Order Check"],
      ["/leak-detector", "Dead-Mile & Waiting Detector"],
      ["/heatmap", "Net Profit Heatmap"],
      ["/ev-simulator", "Petrol vs. EV Simulator"],
      ["/reports", "Monthly PDF Reports"],
      ["/assistant", "KamaiSetu AI Assistant"],
      ["/settings", "App Settings"],
    ];

    for (const [path, heading] of routes) {
      const { unmount } = renderAt(path);
      expect(
        await screen.findByRole("heading", { name: heading }, { timeout: 5000 })
      ).toBeInTheDocument();
      unmount();
    }
  }, 15000);
});
