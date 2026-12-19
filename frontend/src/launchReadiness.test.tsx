import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppContent } from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { ToastProvider } from "./components/ui";
import { AccessibilityProvider } from "./context/AccessibilityContext";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { isAnalyticsAllowed, scrubSensitiveData } from "./lib/telemetry";

describe("Prompt 23: Launch readiness checks", () => {
  it("renders custom 404 page with Back to Dashboard link", async () => {
    render(
      <ThemeProvider>
        <AccessibilityProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={["/unknown-route-xyz"]}>
              <AuthProvider>
                <AppContent />
              </AuthProvider>
            </MemoryRouter>
          </ToastProvider>
        </AccessibilityProvider>
      </ThemeProvider>
    );
    expect(await screen.findByText(/Page Not Found \(404\)/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back to Dashboard/i })).toHaveAttribute(
      "href",
      "/dashboard"
    );
  });

  it("renders Draft Privacy Policy and Terms pages in Hindi & English", async () => {
    render(
      <ThemeProvider>
        <AccessibilityProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={["/privacy"]}>
              <AuthProvider>
                <AppContent />
              </AuthProvider>
            </MemoryRouter>
          </ToastProvider>
        </AccessibilityProvider>
      </ThemeProvider>
    );
    expect(await screen.findByText(/Draft — to be reviewed by a lawyer before launch/i)).toBeInTheDocument();
    expect(screen.getByText(/गोपनीयता नीति/i)).toBeInTheDocument();
  });

  it("scrubs personal and earnings fields from error payloads and disables analytics without consent", () => {
    const scrubbed = scrubSensitiveData({
      email: "rider@example.com",
      gross_paise: 95000,
      amount_paise: 21000,
      route: "/dashboard",
    });
    expect(scrubbed.email).toBe("[REDACTED]");
    expect(scrubbed.gross_paise).toBe("[REDACTED]");
    expect(scrubbed.amount_paise).toBe("[REDACTED]");
    expect(scrubbed.route).toBe("/dashboard");

    localStorage.setItem("kamaisetu_analytics_consent", "0");
    expect(isAnalyticsAllowed()).toBe(false);
  });

  it("catches unexpected render errors in ErrorBoundary with Back to Dashboard button", () => {
    function Boom(): never {
      throw new Error("boom");
    }
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>
    );
    expect(screen.getByText(/Something went wrong/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back to Dashboard/i })).toHaveAttribute(
      "href",
      "/dashboard"
    );
  });
});
