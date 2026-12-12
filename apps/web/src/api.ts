export const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, init);
  const body = await response.json().catch(() => ({}));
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
};

export type GatewayStatus = {
  id: string;
  name: string;
  base_url: string;
  enabled: boolean;
  configured: boolean;
  reachable: boolean;
  model_count: number;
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

export const api = {
  status: () => request<any>("/api/status"),
  models: () => request<ModelRegistry>("/api/models"),
  runs: () => request<{ data: RunResult[] }>("/api/runs"),
  memories: (status = "pending") => request<{ data: MemoryItem[] }>(`/api/memories?status_filter=${status}`),
  imports: () => request<{ data: Array<any> }>("/api/imports"),
  groupChat: (payload: { prompt: string; model_strategy: string; include_memory: boolean; discussion_rounds: number; model_ids: string[]; use_web_search: boolean }) =>
    request<RunResult>("/api/group-chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }),
  run: (payload: { prompt: string; mode: string; model_strategy: string; include_memory: boolean }) =>
    request<RunResult>("/api/runs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }),
  reviewMemory: (id: string, approved: boolean, externalAllowed: boolean) =>
    request<any>(`/api/memories/${id}/review`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ approved, external_allowed: externalAllowed }) }),
  importChatGPT: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<any>("/api/import/chatgpt", { method: "POST", body: form });
  },
};
