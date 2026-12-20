import { StatusCompleted, StatusFailed, StatusIdle, StatusRunning } from "./Icons";

export function RunStatusIcon({ status, size = 14 }: { status?: string; size?: number }) {
  if (status === "failed" || status === "error") return <StatusFailed size={size} />;
  if (status === "running" || status === "pending") return <StatusRunning size={size} />;
  if (status === "completed" || status === "complete") return <StatusCompleted size={size} />;
  return <StatusIdle size={size} />;
}
