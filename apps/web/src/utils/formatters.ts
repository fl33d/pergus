export function runModeLabel(mode?: string) {
  if (!mode) return "Chat";
  if (mode === "group") return "Council";
  return mode[0].toUpperCase() + mode.slice(1);
}

export function capabilityLabel(capability: string) {
  if (capability === "free-models") return "Free";
  if (capability === "json") return "JSON";
  return capability[0].toUpperCase() + capability.slice(1);
}

export function formatContext(value: number) {
  if (value >= 1_000_000) return (value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1) + "M";
  if (value >= 1024) return Math.round(value / 1024) + "K";
  return String(value);
}

export function strategyLabel(strategy: string) {
  if (strategy === "balanced") return "Balanced";
  if (strategy === "fast") return "Fast routing";
  return "Smart routing";
}

export function strategyDescription(strategy: string) {
  if (strategy === "balanced") return "Balance speed and capability";
  if (strategy === "fast") return "Prefer quicker responses";
  return "Choose a suitable model per task";
}
