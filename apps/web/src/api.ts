export const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, init);
  } catch (e) {
    if ((e as { name?: string })?.name === "AbortError") throw e;
    throw new Error("Can't reach the local API. Is the backend running on port 8000?");
  }
  const text = await response.text();
  let body: any;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    throw new Error("The server answered with a web page instead of API data. Check that the backend is running and the /api proxy is configured.");
  }
  if (!response.ok) {
    const message = typeof body.detail === "string" ? body.detail : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return body as T;
}

export type RunResult = {
  id: string;
  prompt: string;
  mode: string;
  status: string;
  answer: string;
  error: string;
  critique?: string;
  plan: Array<{ role: string; task: string; search_queries?: string[] }>;
  worker_results: Array<{ worker: string; assignment: string; output: string; model?: string; provider?: string; gateway?: string; gateway_id?: string; round?: number; status?: string; sources?: Array<{ title: string; url: string; content?: string }> }>;
  events: Array<{ stage: string; status: string; detail: string; model?: string }>;
  sources: Array<{ title: string; url: string; content?: string }>;
  included_memory_count: number;
  pinned?: boolean;
  archived?: boolean;
  folder?: string;
  created_at?: string;
};


export type Folder = {
  id: string;
  name: string;
  run_count?: number;
  created_at?: string;
};


export type ModelCard = {
  id: string;
  model_id: string;
  name: string;
  gateway_id: string;
  gateway_name: string;
  provider: string;
  provider_id?: string | null;
  available: boolean;
  execution_status: string;
  context_length: number | null;
  capabilities: string[];
  supported_parameters: string[];
  score?: number;
  reliability_score?: number;
  speed_score?: number;
  intelligence_score?: number;
  limits?: Record<string, unknown> | string | number;
  pricing?: Record<string, unknown> | string | number;
  pricing_status?: "free" | "paid" | "unknown";
};

export type GatewayStatus = {
  id: string;
  name: string;
  base_url: string;
  enabled: boolean;
  configured: boolean;
  reachable: boolean;
  model_count: number;
  pricing_mode?: "free" | "paid" | "unknown";
  error: string;
};

export type ModelRegistry = {
  configured: boolean;
  data: ModelCard[];
  gateways: GatewayStatus[];
};

export type MemoryItem = {
  id: string;
  title: string;
  content: string;
  status: string;
  external_allowed: boolean;
  created_at?: string;
};

export type StatusInfo = {
  app?: string;
  database?: string;
  gateway: {
    configured?: boolean;
    reachable: boolean;
    ready_models: number;
    error?: string;
    gateways: GatewayStatus[];
  };
  search: { configured: boolean };
};

export const api = {
  status: () => request<StatusInfo>("/api/status"),
  models: () => request<ModelRegistry>("/api/models"),
  runs: (archived = false) => request<{ data: RunResult[] }>(`/api/runs?archived=${archived}&limit=100`),
  updateRun: (id: string, payload: { pinned?: boolean; archived?: boolean; folder?: string }) =>
    request<RunResult>(`/api/runs/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }),
  deleteRun: (id: string) => request<{ id: string; deleted: boolean }>(`/api/runs/${id}`, { method: "DELETE" }),
  folders: () => request<{ data: Folder[] }>("/api/folders"),
  createFolder: (name: string) =>
    request<Folder>("/api/folders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) }),
  renameFolder: (id: string, name: string) =>
    request<Folder>(`/api/folders/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) }),
  deleteFolder: (id: string) => request<{ id: string; deleted: boolean }>(`/api/folders/${id}`, { method: "DELETE" }),
  memories: (status = "pending") => request<{ data: MemoryItem[] }>(`/api/memories?status_filter=${status}`),
  imports: () => request<{ data: Array<any> }>("/api/imports"),
  groupChat: (payload: { prompt: string; model_strategy: string; include_memory: boolean; discussion_rounds: number; model_ids: string[]; use_web_search: boolean }, signal?: AbortSignal) =>
    request<RunResult>("/api/group-chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal }),
  run: (payload: { prompt: string; mode: string; model_strategy: string; include_memory: boolean }, signal?: AbortSignal) =>
    request<RunResult>("/api/runs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal }),
  streamRun: async (
    payload: { prompt: string; mode: string; model_strategy: string; include_memory: boolean },
    onStage: (partial: Partial<RunResult> & { stage?: string }) => void,
    signal?: AbortSignal,
  ): Promise<RunResult> => {
    const response = await fetch(`${API_BASE}/api/runs/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal,
    });
    if (response.status === 404) {
      // Older API versions may not expose streaming; only this known case
      // is safe to retry through the non-streaming endpoint.
      return api.run(payload, signal);
    }
    if (!response.ok) {
      const bodyText = await response.text();
      let detail = "";
      try {
        const body = bodyText ? JSON.parse(bodyText) : {};
        detail = typeof body.detail === "string" ? body.detail : "";
      } catch {
        // Keep the HTTP status as the actionable error when the body is not JSON.
      }
      throw new Error(detail || "Run stream failed (" + response.status + ")");
    }
    if (!response.body) {
      throw new Error("The server did not open the run stream.");
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finalRun: RunResult | null = null;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split("\n\n");
      buffer = blocks.pop() ?? "";
      for (const block of blocks) {
        let ev = "message";
        let dataLine = "";
        for (const line of block.split("\n")) {
          if (line.startsWith("event:")) ev = line.slice(6).trim();
          else if (line.startsWith("data:")) dataLine += line.slice(5).trim();
        }
        if (!dataLine) continue;
        const parsed = JSON.parse(dataLine);
        if (ev === "stage") onStage(parsed);
        else if (ev === "complete") finalRun = parsed as RunResult;
      }
    }
    if (!finalRun) throw new Error("Stream ended before completion");
    return finalRun;
  },
  reviewMemory: (id: string, approved: boolean, externalAllowed: boolean) =>
    request<any>(`/api/memories/${id}/review`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ approved, external_allowed: externalAllowed }) }),
  importChatGPT: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<any>("/api/import/chatgpt", { method: "POST", body: form });
  },
};
