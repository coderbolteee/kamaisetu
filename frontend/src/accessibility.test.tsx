import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { MicConsentModal } from "./components/MicConsentModal";
import { VisualWalkthrough } from "./components/VisualWalkthrough";
import { ToastProvider } from "./components/ui";
import { AccessibilityProvider } from "./context/AccessibilityContext";
import { AuthProvider } from "./context/AuthContext";
import { getTranslations, SUPPORTED_LANGUAGES } from "./i18n";
import { parseVoiceCommand } from "./lib/voiceCommands";
import { OrderCheckPage } from "./pages/OrderCheckPage";

describe("Prompt 19: Digital accessibility, regional languages, and voice", () => {
  it("supports 8 languages in native scripts and falls back to Hindi/English for missing keys", () => {
    expect(SUPPORTED_LANGUAGES.map((l) => l.code)).toEqual([
      "hi",
      "en",
      "mr",
      "gu",
      "ta",
      "te",
      "kn",
      "bn",
    ]);

    const mr = getTranslations("mr");
    expect(mr.nav.dashboard).toBe("डॅशबोर्ड");
    // Missing key falls back to Hindi
    expect(mr.reportsPage.downloadBtn).toBe("PDF रिपोर्ट डाउनलोड करें");

    const ta = getTranslations("ta");
    expect(ta.nav.dashboard).toBe("டாஷ்போர்டு");
    // Missing key falls back to English
    expect(ta.reportsPage.downloadBtn).toBe("Download PDF Report");
  });

  it("parses voice commands for shift, order check, today earnings, and fuel", () => {
    expect(parseVoiceCommand("kaam shuru karo")).toEqual({ type: "start_shift" });
    expect(parseVoiceCommand("काम खत्म")).toEqual({ type: "end_shift" });
    expect(parseVoiceCommand("order check, 80 rupees, 4 km")).toEqual({
      type: "order_check",
      payoutRupees: 80,
      distanceKm: 4,
    });
    expect(parseVoiceCommand("aaj kitna kamaya")).toEqual({ type: "today_earnings" });
    expect(parseVoiceCommand("petrol 200")).toEqual({ type: "add_fuel", amountRupees: 200 });
  });

  it("shows MicConsentModal before microphone use and states audio is never stored", () => {
    const onAccept = vi.fn();
    render(
      <MicConsentModal open={true} onAccept={onAccept} onCancel={() => {}} />
    );
    expect(screen.getByText(/never records or stores/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Allow Voice/i }));
    expect(onAccept).toHaveBeenCalledTimes(1);
  });

  it("opens MicConsentModal on OrderCheckPage when microphone is tapped before consent", () => {
    localStorage.removeItem("kamaisetu_mic_consent");
    const t = getTranslations("en");
    render(
      <AccessibilityProvider>
        <ToastProvider>
          <MemoryRouter>
            <AuthProvider>
              <OrderCheckPage t={t} />
            </AuthProvider>
          </MemoryRouter>
        </ToastProvider>
      </AccessibilityProvider>
    );
    fireEvent.click(screen.getByRole("button", { name: t.simpleOnboarding.micBtn }));
    expect(screen.getByText(/never records or stores/i)).toBeInTheDocument();
  });

  it("renders 4-card VisualWalkthrough and supports Skip", () => {
    const onSkip = vi.fn();
    render(<VisualWalkthrough lang="hi" onSkip={onSkip} />);
    expect(screen.getByText("1 / 4")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Skip/i }));
    expect(onSkip).toHaveBeenCalledTimes(1);
  });
});
