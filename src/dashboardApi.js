import { useEffect, useState } from "react";

const endpoint = import.meta.env.VITE_COACHING_API_URL ||
  "https://script.google.com/macros/s/AKfycbyUuio7IsKT4GPA5gyBEu5TS6QHNTstUc3x9AQgyR6_2i6r5w3ExqA2JSxtUUqFxan5/exec";

export function queryString(values) {
  const query = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== "" && item != null) query.append(key, item);
    }
  });
  return query.toString();
}

export function useDashboardRequest(route, params = {}) {
  const url = route ? endpoint + "?" + queryString({ route, ...params }) : "";
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    setResult(null);
    if (!url) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw Error("Request failed");
        const data = await response.json();
        if (data.error || data.status === "error") throw Error("Request failed");
        if (!controller.signal.aborted) setResult({ url, attempt, data });
      } catch {
        if (!controller.signal.aborted) setResult({ url, attempt, error: true });
      }
    }
    load();
    return () => controller.abort();
  }, [url, attempt]);
  const current = result?.url === url && result?.attempt === attempt ? result : null;
  return { data: current?.data, error: current?.error, retry: () => setAttempt(value => value + 1) };
}
