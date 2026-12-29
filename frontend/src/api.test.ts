import { afterEach, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { request, useResource, REQUEST_TIMEOUT_MS } from "./api";

// A fetch that only settles when its signal is aborted, like a hung server.
const hang = () =>
  vi.fn(
    (_: string, options: RequestInit) =>
      new Promise((_resolve, reject) => {
        options.signal!.addEventListener("abort", () =>
          reject(new DOMException("aborted", "AbortError")),
        );
      }),
  );

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("reports a slow server differently from an unreachable one", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", hang());
  const slow = expect(request("/slow")).rejects.toThrow("phản hồi quá lâu");
  await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
  await slow;
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
  await expect(request("/down")).rejects.toThrow("Không thể kết nối");
});

it("aborts the superseded request when the path changes or unmounts", () => {
  const fetch = hang();
  vi.stubGlobal("fetch", fetch);
  const view = renderHook(({ path }) => useResource(path), {
    initialProps: { path: "/a" },
  });
  view.rerender({ path: "/b" });
  expect(fetch.mock.calls[0][1].signal!.aborted).toBe(true);
  expect(fetch.mock.calls[1][1].signal!.aborted).toBe(false);
  view.unmount();
  expect(fetch.mock.calls[1][1].signal!.aborted).toBe(true);
});
