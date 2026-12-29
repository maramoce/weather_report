import { useCallback, useEffect, useState } from "react";
const base = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");
// Bản Android đặt dài hơn vì máy chủ miễn phí cần gần một phút để thức dậy.
export const REQUEST_TIMEOUT_MS =
  Number(import.meta.env.VITE_REQUEST_TIMEOUT_MS) || 30000;
export async function request<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  const cancel = () => controller.abort();
  options?.signal?.addEventListener("abort", cancel);
  try {
    const response = await fetch(base + path, {
      ...options,
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...options?.headers },
    });
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new Error(
        typeof body?.detail === "string"
          ? body.detail
          : `Yêu cầu chưa thành công (${response.status}). Vui lòng kiểm tra đầu vào.`,
      );
    }
    return (await response.json()) as T;
  } catch (e) {
    if (timedOut)
      throw new Error("Máy chủ phản hồi quá lâu. Vui lòng thử lại.", {
        cause: e,
      });
    if (e instanceof TypeError || e instanceof DOMException)
      throw new Error(
        "Không thể kết nối máy chủ. Kiểm tra kết nối và thử lại.",
        { cause: e },
      );
    throw e;
  } finally {
    clearTimeout(timer);
    options?.signal?.removeEventListener("abort", cancel);
  }
}
export function useResource<T>(path: string) {
  const [state, setState] = useState<{
    path: string;
    data?: T;
    error?: string;
    loading: boolean;
  }>({ path, loading: true });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    request<T>(path, { signal: controller.signal })
      .then((data) => {
        if (active) setState({ path, data, loading: false });
      })
      .catch((e) => {
        if (active) setState({ path, error: e.message, loading: false });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [path, revision]);
  const retry = useCallback(() => {
    setState({ path, loading: true });
    setRevision((n) => n + 1);
  }, [path]);
  return {
    ...(state.path === path
      ? state
      : { loading: true, data: undefined, error: undefined }),
    retry,
  };
}
