import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../components/ui";
import { AuthProvider } from "../context/AuthContext";
import { en } from "../i18n/en";
import { hi } from "../i18n/hi";
import { OnboardingPage } from "./OnboardingPage";

describe("Prompt 16: Simple tap-only onboarding", () => {
  it("completes all 7 steps by tapping only in English and saves settings", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          summary: {
            gross_paise: 80000,
            energy_paise: 21000,
            energy_source: "estimated",
            maintenance_paise: 5000,
            data_paise: 1150,
            other_expenses_paise: 0,
            total_expenses_paise: 27150,
            operating_profit_paise: 52850,
            net_hourly_paise: 6606,
            expense_pct: 33.9,
            daily_profit_paise: 52850,
            monthly_projected_profit_paise: 1374100,
            waiting_opportunity_cost_paise: 0,
          },
        }),
      })
    );

    render(
      <ToastProvider>
        <MemoryRouter>
          <AuthProvider>
            <OnboardingPage t={en} lang="en" onLangChange={() => {}} />
          </AuthProvider>
        </MemoryRouter>
      </ToastProvider>
    );

    // Step 1: pick bike
    expect(screen.getByText(/Step 1 of 7/i)).toBeInTheDocument();
    fireEvent.click(screen.getByText("Hero Splendor"));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    // Step 2: hours
    expect(screen.getByText(/Step 2 of 7/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "10 hrs" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    // Step 3: distance -> tap "I don't know"
    expect(screen.getByText(/Step 3 of 7/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /I don't know/i }));

    // Step 4: days
    expect(screen.getByText(/Step 4 of 7/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "26 days" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    // Step 5: maintenance
    expect(screen.getByText(/Step 5 of 7/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "₹1000" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    // Step 6: phone recharge
    expect(screen.getByText(/Step 6 of 7/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "₹299" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    // Step 7: daily goal
    expect(screen.getByText(/Step 7 of 7/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "₹800" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    // Step 8: summary & finish
    expect(await screen.findByText("Your Daily Cost Estimate")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Save & Open Dashboard/i }));

    await waitFor(() => {
      const saved = localStorage.getItem("kamaisetu_vehicle");
      expect(saved).not.toBeNull();
      const parsed = JSON.parse(saved!);
      expect(parsed.petrol_mileage_km_per_l).toBe(60);
      expect(parsed.daily_working_hours).toBe(10);
      expect(parsed.daily_km).toBe(110); // estimated 10h * 11 km/hr
      expect(parsed.min_desired_hourly_paise).toBe(8000); // ₹800 / 10h = ₹80/hr
    });

    vi.unstubAllGlobals();
  });

  it("renders Hindi onboarding questions and Listen button", () => {
    render(
      <ToastProvider>
        <MemoryRouter>
          <AuthProvider>
            <OnboardingPage t={hi} lang="hi" onLangChange={() => {}} />
          </AuthProvider>
        </MemoryRouter>
      </ToastProvider>
    );

    expect(screen.getByText("आप कौन सी गाड़ी चलाते हैं?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /सुनें/i })).toBeInTheDocument();
  });
});
