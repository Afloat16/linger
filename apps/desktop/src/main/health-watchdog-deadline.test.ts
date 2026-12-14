import { afterEach, describe, expect, it, vi } from "vitest";

import {
  HealthWatchdogModule,
  type HealthGateResult,
} from "./health-watchdog.js";

afterEach(() => vi.useRealTimers());

function heldProbe() {
  let release!: (ok: boolean) => void;
  const pending = new Promise<boolean>((resolve) => {
    release = resolve;
  });
  return { check: vi.fn(() => pending), release };
}

describe("health gate deadlines", () => {
  it("finishes at the deadline while a probe is still pending", async () => {
    vi.useFakeTimers();
    const slow = heldProbe();
    const watchdog = new HealthWatchdogModule();
    let settled: HealthGateResult | undefined;
    const pending = watchdog
      .waitForHealthy(
        [
          { name: "ready", check: async () => true },
          { name: "slow", check: slow.check },
        ],
        { timeoutMs: 50, intervalMs: 10 },
      )
      .then((result) => {
        settled = result;
        return result;
      });
    try {
      await vi.advanceTimersByTimeAsync(50);
      expect(settled).toEqual({
        ok: false,
        failedProbes: ["slow"],
        elapsedMs: 50,
      });
      expect(slow.check).toHaveBeenCalledOnce();
    } finally {
      slow.release(true);
      await pending;
    }
    expect(settled?.ok).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("honors shutdown while waiting for a probe without waiting for its deadline", async () => {
    vi.useFakeTimers();
    const slow = heldProbe();
    const controller = new AbortController();
    const watchdog = new HealthWatchdogModule();
    let settled: HealthGateResult | undefined;
    const pending = watchdog
      .waitForHealthy([{ name: "slow", check: slow.check }], {
        timeoutMs: 60_000,
        signal: controller.signal,
      })
      .then((result) => {
        settled = result;
        return result;
      });
    try {
      await vi.advanceTimersByTimeAsync(10);
      controller.abort();
      await vi.advanceTimersByTimeAsync(0);
      expect(settled).toEqual({
        ok: false,
        aborted: true,
        failedProbes: ["slow"],
        elapsedMs: 10,
      });
    } finally {
      slow.release(false);
      await pending;
    }
    expect(vi.getTimerCount()).toBe(0);
  });

  it("retries failed probes and clears the deadline after a timely recovery", async () => {
    vi.useFakeTimers();
    const check = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
    const watchdog = new HealthWatchdogModule();
    const pending = watchdog.waitForHealthy([{ name: "service", check }], {
      timeoutMs: 50,
      intervalMs: 10,
    });
    await vi.advanceTimersByTimeAsync(10);
    expect(await pending).toEqual({
      ok: true,
      failedProbes: [],
      elapsedMs: 10,
    });
    expect(check).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(0);
  });
});
