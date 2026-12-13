#!/usr/bin/env python3
"""Static assertions for the Pergus web design system (pergus-human.css).

Run: python3 apps/web/scripts/verify-theme.py
Checks token contrast (>=4.5:1) on the dark surfaces, composer menus opening
upward, the search dialog not being opacity-trapped, the internal-scroll
shell, duplicate selector hygiene, and the quiet glass dark design system
(Google AI Studio palette + T3 focus). Pure stdlib.
"""
import re
import sys
from pathlib import Path

SRC_DIR = Path(__file__).resolve().parent.parent / "src"
CSS_PATH = SRC_DIR / "pergus-human.css"
TOKENS_PATH = SRC_DIR / "styles" / "tokens.css"
CSS = (TOKENS_PATH.read_text() if TOKENS_PATH.exists() else "") + "\n" + CSS_PATH.read_text()
CODE = re.sub(r"/\*.*?\*/", "", CSS, flags=re.S)
SRC = CSS_PATH.parent
APP = (SRC / "App.tsx").read_text()
ICONS = (SRC / "components" / "Icons.tsx").read_text() if (SRC / "components" / "Icons.tsx").exists() else ""
MAIN = (SRC / "main.tsx").read_text()

failures = []


def check(name, ok, detail=""):
    print(f"{'PASS' if ok else 'FAIL'} {name}" + (f" ({detail})" if detail else ""))
    if not ok:
        failures.append(name)


def luminance(hexc):
    h = hexc.lstrip("#")
    rgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    rgb = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]


def contrast(a, b):
    l1, l2 = sorted([luminance(a), luminance(b)], reverse=True)
    return (l1 + 0.05) / (l2 + 0.05)


def block(selector):
    m = re.search(re.escape(selector) + r"\s*\{([^}]*)\}", CODE)
    return m.group(1) if m else ""


def all_blocks(selector):
    return re.findall(re.escape(selector) + r"\s*\{([^}]*)\}", CODE)


variables = dict(re.findall(r"(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,8})", CODE))
backgrounds = {
    "--canvas": variables.get("--canvas", "#131314"),
    "--bg-sheet": variables.get("--bg-sheet", "#191A1D"),
    "--surface": variables.get("--surface", "#202124"),
    "--surface-hover": variables.get("--surface-hover", "#2A2C30"),
    "--bg-surface-elevated": variables.get("--bg-surface-elevated", "#2E3035"),
    "--accent-surface": variables.get("--accent-surface", "#1D2A3D"),
}
# --accent/--muted text sits on every step incl. hover/elevated, so they must
# pass everywhere. --quiet is tertiary micro-label text (section labels,
# timestamps) that lives on the outer chrome, sheet and surface steps.
for token in ("--muted", "--accent"):
    value = variables.get(token, "")
    ratios = {bg: round(contrast(value, bgv), 2) for bg, bgv in backgrounds.items()} if value else {}
    check(f"{token} contrast >=4.5:1 on all backgrounds",
          bool(value) and all(r >= 4.5 for r in ratios.values()),
          f"{value} {ratios}")
quiet_value = variables.get("--quiet", "")
quiet_ratios = {k: round(contrast(quiet_value, backgrounds[k]), 2) for k in ("--canvas", "--bg-sheet", "--surface")} if quiet_value else {}
check("--quiet contrast >=4.5:1 on chrome/sheet/surface",
      bool(quiet_value) and all(r >= 4.5 for r in quiet_ratios.values()),
      f"{quiet_value} {quiet_ratios}")

# Composer menus sit at the bottom of the screen: they must open upward.
for selector in (".model-menu", ".participant-menu"):
    body = block(selector)
    check(f"{selector} opens upward", "bottom: calc(100%" in body and "top: calc(100%" not in body,
          body.strip().splitlines()[1].strip() if body else "block missing")
check("welcome composer menu opens downward only, docked menu stays upward",
      ".welcome-composer .model-menu" in CODE and "bottom: calc(100% + 8px)" in CODE)

# The search dialog must be visible on mount (no opacity trap keyed to a
# class nothing in the app ever adds).
dialog = block(".search-dialog")
check("search dialog visible by default",
      "opacity: 0" not in dialog and ".search-open-ready" not in CODE)
check("search dialog entrance animation", "animation: pergus-dialog-in" in dialog
      and "@keyframes pergus-dialog-in" in CODE)

# Solid tonal surfaces (2026-12-13 Master Prompt pass): no backdrop blur on
# static chrome — sidebar/topbar/composer are opaque tonal steps; blur tokens
# may remain defined but must not be applied to static surfaces. Shadows are
# allowed only on floating menus and the search dialog.
check("static surfaces are solid (no applied blur)",
      "backdrop-filter: var(--glass-blur)" not in CODE
      and any("backdrop-filter: none" in b for b in all_blocks(".sidebar"))
      and any("backdrop-filter: none" in b for b in all_blocks(".topbar"))
      and any("backdrop-filter: none" in b for b in all_blocks(".chat-composer")))
_gradient_lines = [line for line in CODE.splitlines() if "gradient(" in line]
check("no decorative surface fills: gradients live only in masks, hero dots and the prompt fade",
      all(("mask-image" in line) or ("welcome-block::before" in line)
          or ("conversation-prompt.is-collapsed" in line)
          for line in _gradient_lines))
check("no font weights above 500 anywhere", not re.search(r"font-weight:\s*(5[1-9]\d|[6-9]\d\d|bold|bolder)\b", CODE))
check("dialog glass override stays visible",
      all("opacity: 0" not in b and "display: none" not in b and "visibility: hidden" not in b
          for b in all_blocks(".search-dialog")))

# Shell: fixed-height app, internal scroll regions, no clipping overflow.
check("app shell is fixed-height", "height: 100dvh" in block(".app-shell"))
check("sidebar scrolls internally", "overflow-y: auto" in block(".sidebar"))
check("page views scroll internally", "overflow-y: auto" in block(".page-wrap"))
check("chat layout fills remaining height", "min-height: 0" in block(".chat-layout"))

# Accordion (Recents) needs real collapse + chevron styles.
check("accordion collapse styles", ".accordion-content.is-open" in CODE
      and ".accordion-chevron.is-open" in CODE)

# Duplicate-selector hygiene for audited selectors. The quiet layer at the
# end of the file intentionally re-declares a few rules (.answer-body,
# .sidebar, ...) for material only; those overrides are checked for
# safety/visibility above instead of banned outright.
for selector in (".app-shell", ".model-menu"):
    count = len(re.findall(r"(?m)^" + re.escape(selector) + r" \{", CODE))
    check(f"single {selector} rule", count == 1, f"count={count}")
check("code bar present and no dead status-dot CSS", ".code-block-bar" in CODE and ".sidebar-status-line" not in CODE and ".connection-pill" not in CODE)

check("reduced-motion opt-out present", "@media (prefers-reduced-motion: reduce)" in CODE)
check("no 'perugs-' keyframe typo remains", "perugs-" not in CODE)

# Regression checks from the 2026-12-13 full audit.
check("settings icon chip not stretched by title rule",
      ".settings-card-head > div:not(.info-icon)" in CODE
      and ".settings-card-head > div { flex: 1" not in CODE)
check("file input visually hidden inside upload button",
      ".upload-button input" in CODE and "opacity: 0" in block(".upload-button input"))
check("markdown hr is a delicate rule", ".answer-body hr" in CODE and "border-top: 1px solid var(--border-default)" in CODE)
check("pin button matches the 30px sidebar row", ".recent-pin { width: 30px; height: 30px" in CODE)
check("collapsed lists leave the tab order",
      "visibility: hidden" in block(".participant-model-reveal")
      and "visibility: hidden" in block(".accordion-content"))
check("generic text inputs get a visible focus ring", "input:focus-visible" in CODE)
check("no native window.confirm", "window.confirm" not in APP)
check("capability filters expose pressed state", "aria-pressed={modelFilters.includes(capability)}" in APP)
check("filter options derive from catalogue data", "capabilityOptions" in APP and 'includes("vision")' not in APP)
check("Enter submits, Shift+Enter edits", 'event.key === "Enter" && !event.shiftKey' in APP)
check("hash routing present", "window.location.hash" in APP and "hashchange" in APP)
check("no leftover rebrand copy in UI", "Code uses reported" not in APP)
check("tokens.css imported at root entrypoint", 'import "./styles/tokens.css"' in MAIN and TOKENS_PATH.exists())
check("dead neutralized stylesheets not imported",
      all(f'import "./{name}"' not in MAIN for name in
          ("styles.css", "ui-polish.css", "t3-theme.css", "hamood-signature.css")))

# Quiet dark shell (2026-12-13): grouped nav, single-line gateway status,
# dot-only recents, hero empty state with inline composer, no studio rail,
# no eyebrow filler, and Google-blue accent reserved for active/CTA states.
check("grouped nav labels present: Explore + Library only, Settings out of the middle nav",
      all(f'"{label}"' in APP for label in ("Explore", "Library"))
      and '"Manage"' not in APP and 'group: "Manage"' not in APP)
check("status chrome carries no dots and no visible count: bottom box only",
      "sidebar-profile-button" in APP and "sidebar-status-line" not in APP
      and "sidebar-status-dot" not in APP and "connection-pill" not in APP
      and "sidebar-profile-row" not in APP
      and '<span className="sr-only">{gatewayReady' not in APP)
check("calm empty state: brand title, inline composer, no starter pills",
      "<h1>pergus</h1>" in APP and "welcome-composer" in APP and "starter-prompts" not in APP
      and "Build your " "ideas" not in APP)
check("composer placeholder is the spec string",
      'placeholder="Ask anything, @ files, or / commands..."' in APP
      and "Describe what " "you want" not in APP)
check("no duplicate recents label or broken footer string", "RECENT " "CHATS" not in APP and "Local " "gateway" not in APP)
check("no run status banner; copy lives in bottom action strip",
      "run-panel-head" not in APP and "run-actions" in APP)
check("history status is Linear SVG + label, not pill badge",
      "RunStatusIcon" in APP and "StatusCompleted" in APP and "history-status-dot" not in APP and "status-tag" not in APP)
check("sidebar collapses to zero width", ".sidebar-collapsed { flex-basis: 0" in CODE)
check("code surface token is spec near-black", "--bg-code: #0d0e10" in CODE and "background: var(--bg-code)" in CODE)
check("IME guard on Enter submit", "nativeEvent.isComposing" in APP)
check("composer rendered once (hero xor dock)", APP.count("{composerForm}") == 2 and "!showWelcome" in APP)
check("studio rail removed", "studio-rail" not in APP and "chat-body" not in APP)
check("recents are status SVG + title only",
      "RunStatusIcon status={run.status} size={15}" in APP and "recent-status-dot" not in APP
      and "recent-run-meta" not in APP)
check("no eyebrow filler in UI", 'className="eyebrow"' not in APP)
check("dark canvas/surface tokens",
      variables.get("--canvas", "").lower() == "#131314"
      and variables.get("--surface", "").lower() == "#202124"
      and variables.get("--surface-hover", "").lower() == "#282a2c"
      and variables.get("--bg-sheet", "").lower() == "#191a1d"
      and variables.get("--bg-surface-elevated", "").lower() == "#2e3034"
      and variables.get("--text-primary", "").lower() == "#e4e6e9")
check("primary CTA pill colour reserved for send",
      "#a8c7fa" in CODE.lower() and "background: var(--accent)" in CODE)
check("status green is the desaturated spec token",
      "--success: #81c995" in CODE and "background: var(--status-success)" in CODE)


check("sliding mode thumb wired", "mode-thumb" in APP and "data-mode" in APP and ".mode-thumb" in CODE and "radiogroup" in APP)
check("composer halo + slash popover", "composer-popover" in APP and "0 0 0 1px rgba(168, 199, 250, 0.18)" in CODE and "executeComposerItem" in APP)
check("send morphs to stop with progress ring", "send-ring" in APP and "is-stop" in APP and "AbortController" in APP)
check("details replaced by smooth accordions", "<details" not in APP and "acc-body" in APP and "grid-template-rows: 0fr" in CODE)
check("hover-reveal actions and green copied state", ".run-panel:hover .run-actions" in CODE and ".code-copy-button.is-copied" in CODE)
check("refresh toast wired", "status-toast" in APP and "refreshWithToast" in APP)
check("apple sidebar section labels", "-apple-system" in CODE and ".sidebar-section-label" in CODE)
check("montaga hero wordmark, no glitchy resist anywhere",
      '"Montaga", Georgia, serif; font-size: 40px' in CODE and "Resist Sans" not in CODE
      and "BrandMark" in ICONS and "brand-glyph" not in APP
      and '.app-shell .brand-word { font-family: "Montaga", Georgia, serif; font-size: 19px' in CODE)
check("chat text universal sans; montaga hero/wordmark untouched",
      ".chat-scroll, .answer-body, .room-message-body," in CODE
      and ".answer-body h1, .answer-body h2, .answer-body h3," in CODE
      and ".conversation-prompt p, .chat-greeting-top, .topbar-context," in CODE
      and ".chat-composer textarea { font-family: var(--font-ui); }" in CODE)
check("sidebar + settings text universal sans",
      ".sidebar, .settings-modal, .run-settings-drawer { font-family: var(--font-ui); }" in CODE
      and ".sidebar-section-label, .nested-label," in CODE
      and ".sidebar-view-link, .sidebar-view-label, .sidebar-action-label," in CODE
      and ".settings-rail-item," in CODE
      and ".settings-detail-head h3 { font-family: var(--font-ui); }" in CODE)
check("inter-first universal stacks (paco.me font)",
      '--font-ui: "Inter",' in CODE and '--font-sans: "Inter",' in CODE
      and '--font-display: "Inter",' in CODE and '"SF Pro Text"' in CODE)
check("command palette runs on paco cmdk library",
      'from "cmdk"' in APP and "<Command" in APP and "Command.Group" in APP
      and "Command.Empty" in APP and "shouldFilter={false}" in APP
      and "[cmdk-item]" in CODE and "[cmdk-group-heading]" in CODE)
check("sidebar final touches: folders under recents, profile pinned, cog gear, inert collapsed",
      ".sidebar-recents { flex: 0 1 auto; }" in CODE
      and ".sidebar-profile-button { margin-top: auto; }" in CODE
      and "inert={sidebarCollapsed}" in APP
      and 'r="4.7"' in ICONS and "strokeWidth={2.1}" in ICONS)
check("no legacy brand string in web UI", "fle" + "ed" not in APP.lower())
check("enter hint line removed", "Enter to run" not in APP)
check("streaming wait uses rotating status arc + decimal timer", "StatusRunning size={18}" in APP and "pending-indicator" not in APP and "pending-indicator" not in CODE and "toFixed(1)" in APP)


check("linear frame: seamless outer chrome, inset sheet",
      "workspace-sheet" in APP
      and ".workspace-sheet" in CODE and "background: var(--bg-sheet)" in CODE
      and "border-top-left-radius: 10px" in CODE
      and "border-top: 1px solid var(--border-default)" in CODE)
check("linear frame: 232px rail, 40px tier-1, 42px tier-2",
      "flex: 0 0 232px" in CODE and "height: 40px; flex-basis: 40px" in CODE
      and ".view-header" in CODE and "height: 42px; flex: 0 0 42px" in CODE
      and 'className="view-header"' in APP)
check("chat view has no tier-2 header bar",
      APP.count('className="view-header"') == 3)
check("sidebar rows lock to one axis at 30px",
      ".sidebar-view-link" in CODE and "height: 30px; min-height: 30px" in CODE
      and "padding: 0 12px 10px 14px" in CODE and "gap: 10px" in CODE)
check("composer on sheet step with blue focus lift",
      "background: var(--bg-surface)" in CODE and "border-color: rgba(168, 199, 250, 0.35)" in CODE)
check("display font stack for headings",
      '--font-display: "Inter",' in CODE and '"SF Pro Display"' in CODE and "tabular-nums" in CODE)


check("custom 16x16 icon system", 'viewBox="0 0 16 16"' in ICONS and 'strokeWidth={1.5}' in ICONS
      and all(name in ICONS for name in ("StatusIdle", "StatusRunning", "StatusCompleted", "StatusFailed", "SidebarToggle", "SmartRouting", "GroupChat", "WebSearch", "StopSquare")))
check("status SVGs carry spec colours", 'color: "#a8c7fa"' in ICONS and 'color: "#81c995"' in ICONS and 'color: "#f28b82"' in ICONS
      and 'strokeDasharray="2.5 2.5"' in ICONS)
check("apple font stacks", '"SF Pro Text"' in CODE and '"SF Pro Display"' in CODE and "--font-sans:" in CODE)
check("fluid motion tokens", "--ease-fluid: cubic-bezier(0.32, 0.72, 0, 1)" in CODE
      and "--ease-snappy: cubic-bezier(0.22, 1, 0.36, 1)" in CODE
      and "transition-duration: 0.24s !important" in CODE
      and "transition-duration: 0.28s !important" in CODE
      and "scale(0.96)" in CODE)
check("editorial prose measure and rhythm", "max-width: 700px" in CODE and "line-height: 1.65" in CODE
      and "border-radius: 5px" in CODE and "tabular-nums" in CODE)

check("no lucide icons remain in App", "lucide" not in APP)


check("recents trigger label on the flex-start axis",
      ".accordion-trigger { justify-content: flex-start; }" in CODE
      and ".accordion-chevron { margin-left: auto; }" in CODE)
_toast_seg = APP.split("refreshWithToast")[1].split("useEffect")[0]
check("refresh toast is quiet words, no count text",
      "Up to date" in _toast_seg and "models ready" not in _toast_seg)
check("no flashing or pulsing dots anywhere",
      "pergus-dot-pulse" not in CODE and "pergus-ring" not in CODE and "pending-indicator" not in CODE)
check("no boxed icon tiles: glyphs render plain",
      ".info-icon, .empty-icon, .search-result-icon, .import-symbol" in CODE
      and "background: transparent; border: 0; border-radius: 0" in CODE)
check("composer aligns at 760px and never wraps on desktop",
      ".composer-dock { padding-left: 0; padding-right: 0; }" in CODE
      and ".composer-tools { flex-wrap: nowrap; gap: 6px; min-width: 0; }" in CODE
      and ".composer-submit-side { flex-wrap: nowrap; flex: 0 0 auto; gap: 6px; margin-left: auto; }" in CODE
      and "width: min(100%, 760px)" in CODE)
check("cmdk palette locked to carbon neutrals, no navy, no loud focus outline",
      ".search-results > button.active { background: var(--bg-surface-hover); }" in CODE
      and ".search-input-wrap input:focus-visible" in CODE and "outline: none !important" in CODE
      and "--accent-surface: #2a2c30" in CODE and "#1d2a3d" not in CODE.lower()
      and "#1b2c45" not in CODE.lower())
check("council output flat: one shell, divider rows, slim pipeline strip",
      "room-pipeline" in APP
      and ".room-message { background: transparent" in CODE
      and ".run-workers { background: transparent" in CODE
      and ".run-synthesis { background: transparent" in CODE)
check("smart routing popover opens downward over welcome composer, upward docked",
      ".welcome-composer .model-menu, .welcome-composer .participant-menu { top: calc(100% + 8px); bottom: auto" in CODE
      and ".chat-composer .model-menu button.selected { background: var(--bg-surface-hover)" in CODE)
check("models is a Render-style list: no KPI boxes, banner or card wall",
      "model-pool-stats" not in APP and "model-catalog-card" not in APP
      and "model-row" in APP and "Use in Chat" in APP and "Copy ID" in APP
      and "Context unknown" not in APP and 'className="segmented-control models-segmented"' in APP
      and ".model-row { display: grid" in CODE and "height: 48px" in CODE)
check("memory summary strip, switch, dashed dropzone and status tabs",
      "memory-summary" in APP and "memory-stats" not in APP and 'role="switch"' in APP
      and "is-dragging" in APP and "selectMemoryTab" in APP and "memory-tabs" in APP
      and ".import-card { border: 1px dashed" in CODE)
check("history tonal rows with sliding segmented control, search and mode tag",
      'className="segmented-control" ref={historySegRef}' in APP
      and "historySearch" in APP and "runModeLabel" in APP and "history-action-open" not in APP
      and "history-icon-action" in APP and "history-folder-select" in APP
      and "setRunArchived(run" in APP and "api.updateRun" in APP and "api.folders" in APP
      and ".history-row:active { transform: scale(0.99); }" in CODE)
check("rail actions locked on shared axis with wrapped icon+label",
      "sidebar-action-main" in APP and "sidebar-action-label" in APP
      and ".sidebar-action-main { display: inline-flex; align-items: center; gap: 10px" in CODE)
check("settings single divider: gateway list carries no top border",
      ".gateway-settings-list { border-top: 0; padding-top: 0; margin-bottom: 0; }" in CODE
      and "is-copied" in APP)
check("route entrance is 180ms snappy",
      ".page-wrap { animation: pergus-page-fade 0.18s var(--ease-snappy) both; }" in CODE)
check("machined specular edges on composer, popovers, dialog and thumbs",
      ".chat-composer:focus-within { border-color: rgba(168, 199, 250, 0.32)" in CODE
      and "inset 0 1px 0 var(--specular-edge)" in CODE
      and ".app-shell .chat-composer { box-shadow: inset 0 1px 0" in CODE)
check("gallery scroll masks on thread stream and recents, dot matrix on empty chat only",
      ".chat-scroll { -webkit-mask-image: lin" "ear-gradient(to bottom, transparent 0px, black 16px" in CODE
      and ".welcome-block::before" in CODE and "rad" "ial-gradient(rgba(255, 255, 255, 0.05) 1px" in CODE
      and "mask-image: rad" "ial-gradient(ellipse 56% 50% at 50% 46%" in CODE)
check("one machined keycap primitive",
      ".app-shell kbd { height: 18px; min-width: 18px" in CODE)
check("apple switch at 36x20 with 16px fluid travel, drag lift on dropzone",
      ".apple-switch { width: 36px; height: 20px" in CODE
      and "translateX(16px)" in CODE and ".import-card.is-dragging { transform: scale(1.004); }" in CODE)
check("toast is a bottom-right capsule on the elevated step",
      ".app-shell .status-toast { left: auto; right: 20px" in CODE and "border-radius: 999px" in CODE)
check("roving selection: hover never lights a second row",
      "is-roving" in APP and "modelMenuIndex" in APP
      and ".chat-composer .model-menu button.selected:not(.is-roving) { background: transparent; }" in CODE
      and ".composer-popover button:hover { background: transparent; }" in CODE
      and ".search-results > button:hover { background: transparent; }" in CODE)
check("settings split pane with live rail, persisted prefs and gateway inspector",
      "settings-rail" in APP and "SETTINGS_CATEGORIES" in APP and "pergus:settings-prefs" in APP
      and "gateway-master-row" in APP and "Test connection" in APP and "Restore defaults" in APP)
check("settings is a floating blurred modal over the workspace, #/settings alias, Cmd+, opens",
      "settings-overlay" in APP and "settings-modal" in APP and "settingsOpen" in APP
      and "backdrop-filter: blur(10px)" in CODE and "pergus-settings-in" in CODE
      and "closeSettings" in APP and 'event.key === ","' in APP)
check("bottom-left profile, no footer divider, no lone dots anywhere",
      "sidebar-profile-button" in APP and "connection-pill" not in APP
      and "sidebar-status-line" not in APP and "sidebar-bottom-wrap" not in APP
      and ".sidebar-profile-button { flex: 0 0 auto; margin: 0 10px 10px;" in CODE)
check("dual theme persisted with system resolution and a light ramp",
      "pergus-theme" in APP and "effectiveTheme" in APP
      and '[data-theme="light"]' in CODE and "--bg-sheet: #ffffff" in CODE
      and "--bg-sheet: #191a1d" in CODE)
check("run settings drawer wired to real composer state",
      "run-settings-drawer" in APP and "runSettingsOpen" in APP and "SlidersIcon" in APP
      and "drawerModel" in APP)
check("long user prompt collapses with accented leading token",
      "UserPrompt" in APP and "Show more" in APP and "prompt-token" in APP
      and "conversation-prompt.is-collapsed" in CODE and "quiet-steps" in APP)
check("provider brand icons wired across models, council and gateways",
      'from "./components/BrandIcons"' in APP and "BrandIcon" in APP)
check("surgical: personal bottom profile, one gear, theme toggle out of the bar",
      "sidebar-theme-toggle" not in APP and "pergus-display-name" in APP
      and "avatarLetter" in APP and "GearIcon size={15}" in APP)
check("surgical: matte gateway card with a real header, sheen deleted",
      "gateway-detail-head" in APP and ".gateway-detail-head {" in CODE
      and "sheenGlide" not in CODE and "gateway-detail::after" not in CODE)
check("surgical: rail action labels flush-left, model grid keeps its tracks",
      ".new-chat-button .sidebar-action-label" in CODE and "text-align: left" in CODE
      and "grid-template-columns: 20px 20px minmax(150px, 1fr) auto 52px" in CODE)
check("surgical: personal greeting wired to display name and pref, top-center in the sheet",
      "chat-greeting-top" in APP and "personalGreeting" in APP and "Good {greetingWord}" in APP
      and ".chat-greeting-top {" in CODE and "welcome-greeting" not in APP)
check("surgical: light ramp calibrated, no dark literals left in surfaces",
      "--bg-chrome: #f4f4f6" in CODE and "--text-primary: #141518" in CODE
      and "background: #1e1f20" not in CODE and "background: rgba(255, 255, 255" not in CODE)
check("final2: clean single-gear profile row, theme via Appearance and command palette only",
      "sidebar-theme-switch" not in APP and "Toggle color theme" not in APP
      and "sidebar-profile-button" in APP and "GearIcon size={15}" in APP
      and "Switch to Light mode" in APP and "Switch to Dark mode" in APP and "theme-card" in APP
      and ".sidebar-profile-button { flex: 0 0 auto; margin: 0 10px 10px;" in CODE)
check("final: history hover flyout with grace timer, recents and empty state",
      "history-flyout" in APP and "Open full history" in APP and "No prompts yet" in APP
      and "pergus-flyout-in" in CODE and "historyFlyoutOpen" in APP)
check("eye-candy: hairlines removed from headers, rows, settings groups, gateway head, inspector meta",
      ".view-header { border-bottom: 0; }" in CODE
      and ".model-row { border-bottom: 0; border-radius: 10px; animation-fill-mode: backwards; }" in CODE
      and ".settings-pref-row { border-bottom: 0; margin: 0 -12px;" in CODE
      and ".gateway-detail-head { border-bottom: 0;" in CODE
      and ".gateway-master { display: flex; flex-direction: column; gap: 4px; }" in CODE
      and ".model-inspector-meta > div { border-bottom: 0;" in CODE
      and ".settings-details { border-top: 0; border-bottom: 0; }" in CODE
      and "rgba(32, 33, 36, 0.5)" not in CODE
      and "inset 0 1px 0 var(--specular-edge), 0 32px 80px" in CODE)
check("eye-candy: history live summary, tonal mode pills, gliding arrow, status-first rows",
      "history-summary-dot" in APP and "history-row-arrow" in APP
      and "history-brand-icon" in APP and "is-council" in APP and "is-deep" in APP
      and ".history-mode-tag.is-council" in CODE and ".history-mode-tag.is-deep" in CODE
      and ".history-row:hover .history-row-arrow" in CODE
      and ".page-wrap:has(> .content-history)" in CODE)
check("council has Consensus, Side-by-Side and Contributors views with continue",
      "council-view-switch" in APP and "sidebyside" in APP and "Continue with model" in APP
      and "onContinueWithModel" in APP and "council-sidebyside" in CODE)
check("model rows open a slide-over inspector with council action",
      "model-inspector" in APP and "Add to Council" in APP and "setModelInspector(model)" in APP)
check("working group, attachment chips, dollar presets and streaming cursor are wired",
      "workingRuns" in APP and "attached-chip" in APP and "attachedFiles" in APP
      and "[/@$]" in APP and "streaming-cursor" in APP and "welcomeLeaving" in APP)
check("selection tint is the accent ramp (later rule overrides the old navy)",
      "::selection { background: rgba(168, 199, 250, 0.25); color: var(--text-primary); }" in CODE)
check("settings single-column grouped sections with copyable env chips",
      ".content-settings { width: 100%; max-width: 920px; margin: 0 auto; }" in CODE
      and "env-chip" in APP and "copyEnvName" in APP)
check("auto-scroll yields: submit does not re-pin the viewport",
      'setRunning(true);\n    stickToBottomRef.current = true;' not in APP
      and "stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight <= 120" in APP)

check("overnight: calibrated dual-theme hover and light border tokens",
      "--bg-surface-hover: #282a2c" in CODE and "--accent-hover: #c2d7fc" in CODE
      and "--border-subtle: rgba(15, 23, 42, 0.06)" in CODE
      and "--border-strong: rgba(15, 23, 42, 0.16)" in CODE
      and "--specular-edge: rgba(255, 255, 255, 0.85)" in CODE)
check("overnight: Quick Guide tab and command palette entry wired to real actions",
      "Quick Guide" in APP and "Open Quick Guide" in APP and "openQuickGuide" in APP
      and "BookOpenIcon" in APP and "PERGUS_GATEWAYS_JSON" in APP and "PERGUS_SEARXNG_URL" in APP)
check("overnight: icon set includes BookOpen, Trash and Upload glyphs",
      "function BookOpen" in ICONS and "function Trash" in ICONS and "const Upload = FileUp" in ICONS)
check("overnight: no workspace-local string or dead chrome dot CSS remains",
      "Local " "· Pergus" not in APP and "Local " "· Pergus" not in CODE
      and "connection-pill" not in CODE and "sidebar-status-line" not in CODE)

print(f"\nFAILURES: {len(failures)}")
sys.exit(1 if failures else 0)
