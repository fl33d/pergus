import type { CSSProperties, ReactNode } from "react";

/* Pergus icon system — one hand-tuned 16x16 stroke grid for all core chrome.
   Every glyph shares viewBox 0 0 16 16, fill none, stroke currentColor,
   strokeWidth 1.5, round caps/joins, so nav/composer/thread icons carry
   identical visual weight at 13-16px. Status glyphs are the Linear set:
   dashed idle ring, rotating blue arc, green ringed check, red ringed x. */

export type IconProps = {
  size?: number;
  className?: string;
  style?: CSSProperties;
};

function Svg({ size = 16, className, style, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/* ----- Linear status glyphs ----- */

export function StatusIdle({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <circle cx="8" cy="8" r="5.4" strokeDasharray="2.5 2.5" />
    </Svg>
  );
}

export function StatusRunning({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={`icon-status-running ${className ?? ""}`} style={{ color: "#a8c7fa", ...style }}>
      <circle cx="8" cy="8" r="5.2" strokeDasharray="17 15.7" />
    </Svg>
  );
}

export function StatusCompleted({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={{ color: "#81c995", ...style }}>
      <circle cx="8" cy="8" r="5.4" />
      <path d="m5.5 8.3 1.8 1.8 3.3-3.7" />
    </Svg>
  );
}

export function StatusFailed({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={{ color: "#f28b82", ...style }}>
      <circle cx="8" cy="8" r="5.4" />
      <path d="m5.9 5.9 4.2 4.2M10.1 5.9l-4.2 4.2" />
    </Svg>
  );
}

/* ----- Navigation ----- */

export function Chat({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M3 12.8V4.9A1.9 1.9 0 0 1 4.9 3h6.2A1.9 1.9 0 0 1 13 4.9v4.2a1.9 1.9 0 0 1-1.9 1.9H6.2L3 12.8Z" />
    </Svg>
  );
}

export function History({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M13.3 8a5.3 5.3 0 1 1-1.6-3.8" />
      <path d="M13.5 2.7v2.6h-2.6" />
      <path d="M8 5.2V8l1.9 1.3" />
    </Svg>
  );
}

export function Memory({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M8 2.6 13.6 5.3 8 8 2.4 5.3Z" />
      <path d="m2.9 8.1 5.1 2.5 5.1-2.5" />
      <path d="m2.9 10.9 5.1 2.5 5.1-2.5" />
    </Svg>
  );
}

export function Models({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <rect x="4.6" y="4.6" width="6.8" height="6.8" rx="1.6" />
      <rect x="6.7" y="6.7" width="2.6" height="2.6" rx="0.7" />
      <path d="M6.2 4.6V2.9M9.8 4.6V2.9M6.2 13.1v-1.7M9.8 13.1v-1.7M4.6 6.2H2.9M4.6 9.8H2.9M13.1 6.2h-1.7M13.1 9.8h-1.7" />
    </Svg>
  );
}

export function Settings({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M2.7 5.2h7.1M12.8 5.2h.5" />
      <circle cx="11.3" cy="5.2" r="1.5" />
      <path d="M2.7 10.8h1M6.7 10.8h6.6" />
      <circle cx="5.2" cy="10.8" r="1.5" />
    </Svg>
  );
}

export function BrandMark({ size = 18, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <rect x="2.6" y="2.6" width="10.8" height="10.8" rx="3" />
      <path d="M6.2 11.2V4.8h2.5a2.1 2.1 0 0 1 0 4.2H6.2" />
    </Svg>
  );
}

export function SidebarToggle({ size = 16, className, style, expanded = true }: IconProps & { expanded?: boolean }) {
  return (
    <Svg size={size} className={className} style={style}>
      <rect x="2.6" y="3" width="10.8" height="10" rx="2" />
      <path d="M6.1 3v10" />
      {expanded ? <path d="m10.4 6.2-1.5 1.8 1.5 1.8" /> : <path d="m8.2 6.2 1.5 1.8-1.5 1.8" />}
    </Svg>
  );
}

export function Plus({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M8 3.2v9.6M3.2 8h9.6" />
    </Svg>
  );
}

export const NewChat = Plus;

export function QuickSearch({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <circle cx="7" cy="7" r="3.9" />
      <path d="m10 10 3.3 3.3" />
    </Svg>
  );
}

/* ----- Composer ----- */

export function SmartRouting({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M4.7 8h1.9M9.4 8h1.9" />
      <circle cx="3.2" cy="8" r="1.5" />
      <rect x="6.6" y="5.4" width="2.8" height="5.2" rx="0.8" />
      <circle cx="12.8" cy="8" r="1.5" />
    </Svg>
  );
}

export function GroupChat({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <circle cx="6" cy="5.6" r="2.3" />
      <path d="M2.6 12.8c.5-1.9 1.8-2.9 3.4-2.9 1 0 1.9.3 2.5.9" />
      <path d="M11.3 3.7a2.3 2.3 0 0 1 1.8 3.5" />
      <path d="M11.5 10c1 .4 1.7 1.3 2 2.8" />
    </Svg>
  );
}

export function WebSearch({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M2.5 8h11" />
      <path d="M8 2.5c1.6 1.5 2.4 3.4 2.4 5.5s-.8 4-2.4 5.5c-1.6-1.5-2.4-3.4-2.4-5.5s.8-4 2.4-5.5Z" />
    </Svg>
  );
}

export function Mic({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <rect x="6" y="2.4" width="4" height="6.8" rx="2" />
      <path d="M4.2 7.2a3.8 3.8 0 0 0 7.6 0" />
      <path d="M8 11v2.1M5.6 13.1h4.8" />
    </Svg>
  );
}

export function ArrowUp({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M8 12.8V3.4" />
      <path d="m4.2 6.8 3.8-3.8 3.8 3.8" />
    </Svg>
  );
}

export function ArrowDown({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M8 3.2v9.4" />
      <path d="m4.2 9.2 3.8 3.8 3.8-3.8" />
    </Svg>
  );
}

export function StopSquare({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <rect x="4" y="4" width="8" height="8" rx="1.6" fill="currentColor" stroke="none" />
    </Svg>
  );
}

/* ----- Thread ----- */

export function Copy({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M10.8 5.6V4.1A1.6 1.6 0 0 0 9.2 2.5H4.1A1.6 1.6 0 0 0 2.5 4.1v5.1a1.6 1.6 0 0 0 1.6 1.6h1.3" />
      <rect x="5.4" y="5.4" width="8.1" height="8.1" rx="1.8" />
    </Svg>
  );
}

export function Check({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="m3.2 8.6 3.1 3.1L12.9 5" />
    </Svg>
  );
}

export function Chevron({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="m4.2 6.2 3.8 3.8 3.8-3.8" />
    </Svg>
  );
}

export function Refresh({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M13.3 8a5.3 5.3 0 1 1-1.6-3.8" />
      <path d="M13.5 2.7v2.6h-2.6" />
    </Svg>
  );
}

export function Archive({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <rect x="2.6" y="3" width="10.8" height="2.6" rx="0.8" />
      <path d="M3.8 5.6v6.9a1.3 1.3 0 0 0 1.3 1.3h5.8a1.3 1.3 0 0 0 1.3-1.3V5.6" />
      <path d="M6.4 8h3.2" />
    </Svg>
  );
}

export function FileUp({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M4 2.6h5.2l3.2 3.2v7.6H4Z" />
      <path d="M9.2 2.6v3.2h3.2" />
      <path d="M8 11.6v-4.2M6.1 9.4 8 7.5l1.9 1.9" />
    </Svg>
  );
}

export function BookOpen({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M8 3.4C6.9 2.3 5.2 1.9 3.2 2.1v9.5c2-.2 3.7.2 4.8 1.3 1.1-1.1 2.8-1.5 4.8-1.3V2.1c-2-.2-3.7.2-4.8 1.3Z" />
      <path d="M8 3.4v9.5" />
    </Svg>
  );
}

export function Trash({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M2.8 4.1h10.4M6.1 4.1V2.7h3.8v1.4M4.3 4.1l.7 9.3h6l.7-9.3M6.5 6.5v4M9.5 6.5v4" />
    </Svg>
  );
}

export const Upload = FileUp;

export function Menu({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M3 4.5h10M3 8h10M3 11.5h10" />
    </Svg>
  );
}

export function Pin({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M9.8 2.4 13.6 6.2l-2.7.8-2.5 2.5.2 2.8-1 1-2.5-2.5-3 3-1-1 3-3L1.6 7.3l1-1 2.8.2L7.9 4Z" />
      <path d="m7.2 10.8 2 2" />
    </Svg>
  );
}

export function Folder({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M2.5 4.4a1.1 1.1 0 0 1 1.1-1.1h2.8l1.5 1.9h4.5a1.1 1.1 0 0 1 1.1 1.1V12a1.1 1.1 0 0 1-1.1 1.1H3.6A1.1 1.1 0 0 1 2.5 12Z" />
    </Svg>
  );
}

export function FolderPlus({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M2.5 4.4a1.1 1.1 0 0 1 1.1-1.1h2.8l1.5 1.9h4.5a1.1 1.1 0 0 1 1.1 1.1V12a1.1 1.1 0 0 1-1.1 1.1H3.6A1.1 1.1 0 0 1 2.5 12Z" />
      <path d="M8 8.2v3M6.5 9.7h3" />
    </Svg>
  );
}

export function Send({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M13.4 2.6 7 9" />
      <path d="M13.4 2.6 9.7 13.4 7 9 2.6 6.3Z" />
    </Svg>
  );
}

export function ShieldCheck({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M8 2.5 13 4v4c0 3.2-2.1 5.2-5 6-2.9-.8-5-2.8-5-6V4Z" />
      <path d="m5.8 8 1.6 1.6 2.8-3" />
    </Svg>
  );
}

export function Lock({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <rect x="3.4" y="7" width="9.2" height="6" rx="1.6" />
      <path d="M5.6 7V5a2.4 2.4 0 0 1 4.8 0v2" />
      <circle cx="8" cy="10" r="1.1" />
    </Svg>
  );
}

export function X({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="m4 4 8 8M12 4l-8 8" />
    </Svg>
  );
}

export function ChevronRight({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="m6.2 4.2 3.8 3.8-3.8 3.8" />
    </Svg>
  );
}

export function ArrowRight({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M3.2 8h9.4" />
      <path d="m9.2 4.2 3.8 3.8-3.8 3.8" />
    </Svg>
  );
}

export function ArrowUpRight({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="m5.5 10.5 7-7" />
      <path d="M6.5 3.5h6v6" />
    </Svg>
  );
}

export function Database({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <ellipse cx="8" cy="3.4" rx="4.6" ry="1.8" />
      <path d="M3.4 3.4v9.2c0 1 2.1 1.8 4.6 1.8s4.6-.8 4.6-1.8V3.4" />
      <path d="M3.4 8c0 1 2.1 1.8 4.6 1.8s4.6-.8 4.6-1.8" />
    </Svg>
  );
}

/* Aliases with the Icon suffix for call sites that read better that way. */
export {
  Chat as ChatIcon,
  History as HistoryIcon,
  Memory as MemoryIcon,
  Models as ModelsIcon,
  Settings as SettingsIcon,
  Plus as PlusIcon,
  QuickSearch as QuickSearchIcon,
  SmartRouting as SmartRoutingIcon,
  GroupChat as GroupChatIcon,
  WebSearch as WebSearchIcon,
  Mic as MicIcon,
  ArrowUp as ArrowUpIcon,
  ArrowDown as ArrowDownIcon,
  StopSquare as StopSquareIcon,
  Copy as CopyIcon,
  Check as CheckIcon,
  Chevron as ChevronIcon,
  Refresh as RefreshIcon,
  Archive as ArchiveIcon,
  FileUp as FileUpIcon,
  BookOpen as BookOpenIcon,
  Trash as TrashIcon,
  Upload as UploadIcon,
  Menu as MenuIcon,
  Pin as PinIcon,
  Folder as FolderIcon,
  FolderPlus as FolderPlusIcon,
  Send as SendIcon,
  ShieldCheck as ShieldCheckIcon,
  Lock as LockIcon,
  X as XIcon,
  ChevronRight as ChevronRightIcon,
  ArrowRight as ArrowRightIcon,
  ArrowUpRight as ArrowUpRightIcon,
  Database as DatabaseIcon,
  BrandMark as BrandMarkIcon,
};

export function Gear({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <circle cx="8" cy="8" r="4.7" />
      <circle cx="8" cy="8" r="1.9" />
      <path strokeWidth={2.1} d="M8 1.4v3M8 11.6v3M1.4 8h3M11.6 8h3M3.3 3.3l2.1 2.1M10.6 10.6l2.1 2.1M12.7 3.3l-2.1 2.1M5.4 10.6l-2.1 2.1" />
    </Svg>
  );
}

export function Sun({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <circle cx="8" cy="8" r="2.7" />
      <path d="M8 1.6v1.7M8 12.7v1.7M1.6 8h1.7M12.7 8h1.7M3.5 3.5l1.2 1.2M11.3 11.3l1.2 1.2M12.5 3.5l-1.2 1.2M4.7 11.3l-1.2 1.2" />
    </Svg>
  );
}

export function Moon({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M13.4 10.1A5.6 5.6 0 1 1 5.9 2.6a4.5 4.5 0 0 0 7.5 7.5Z" />
    </Svg>
  );
}

export function Sliders({ size = 16, className, style }: IconProps) {
  return (
    <Svg size={size} className={className} style={style}>
      <path d="M2.5 4.2h11M2.5 8h11M2.5 11.8h11" />
      <circle cx="5.4" cy="4.2" r="1.6" />
      <circle cx="10.4" cy="8" r="1.6" />
      <circle cx="7.2" cy="11.8" r="1.6" />
    </Svg>
  );
}
