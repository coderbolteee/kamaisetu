import { act, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConnectionBanner } from "../components/ConnectionBanner";
import { ToastProvider, useToast } from "../components/ui";
import {
  FRIENDLY_CONFIG_ERROR,
  FRIENDLY_CONNECTION_ERROR,
  fetchWithRetry,
  resolveApiBaseUrl,
  setGlobalConnectionError,
  toFriendlyError,
} from "./api";

function ToastHarness() {
  const { showToast } = useToast();
  return (
    <div>
      <button type="button" onClick={() => showToast("Error A", "error")}>
        Trigger A
      </button>
      <button type="button" onClick={() => showToast("Error B", "error")}>
        Trigger B
      </button>
    </div>
  );
}

describe("Prompt 15: stability, retry limit, and single-message errors", () => {
  afterEach(() => {
    setGlobalConnectionError(null);
    vi.unstubAllGlobals();
  });

  it("reads API address only from VITE_API_BASE_URL and flags missing or invalid URLs", () => {
    expect(resolveApiBaseUrl("")).toEqual({ url: null, error: FRIENDLY_CONFIG_ERROR });
    expect(resolveApiBaseUrl("not-a-url")).toEqual({ url: null, error: FRIENDLY_CONFIG_ERROR });
    expect(resolveApiBaseUrl("http://localhost:8001/")).toEqual({
      url: "http://localhost:8001",
      error: null,
    });
  });

  it("normalizes raw technical/network errors into plain Hindi and English", () => {
    expect(toFriendlyError(new TypeError("Failed to fetch"))).toBe(FRIENDLY_CONNECTION_ERROR);
    expect(toFriendlyError("Traceback (most recent call last)...")).toBe(FRIENDLY_CONNECTION_ERROR);
    expect(toFriendlyError("Unauthorized", 401)).toContain("login");
    expect(toFriendlyError("Rate limit", 429)).toContain("Too many requests");
  });

  it("stops automatic GET retries after 3 attempts with increasing delays", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchWithRetry("http://localhost:8001/api/dashboard", { method: "GET" }, 3, [1, 2, 4])
    ).rejects.toThrow();

    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("shows only one error toast at a time and merges identical errors", async () => {
    render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>
    );

    act(() => {
      screen.getByText("Trigger A").click();
      screen.getByText("Trigger A").click();
    });
    expect(screen.getAllByText("Error A")).toHaveLength(1);

    act(() => {
      screen.getByText("Trigger B").click();
    });
    await waitFor(() => {
      expect(screen.queryByText("Error A")).not.toBeInTheDocument();
    });
    expect(screen.getAllByText("Error B")).toHaveLength(1);
  });

  it("hides ConnectionBanner on landing page / and shows it with Retry on app screens", () => {
    setGlobalConnectionError(FRIENDLY_CONNECTION_ERROR);

    const { unmount } = render(
      <MemoryRouter initialEntries={["/"]}>
        <ConnectionBanner retryLabel="Retry" />
      </MemoryRouter>
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <ConnectionBanner retryLabel="Retry" />
      </MemoryRouter>
    );
    expect(screen.getByRole("alert")).toHaveTextContent(FRIENDLY_CONNECTION_ERROR);
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});
