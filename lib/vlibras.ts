// VLibras 7 helpers (no React, no Next imports, so tests can load them).
//
// VLibras 7 (vlibras.gov.br/app/vlibras-plugin.js) draws its panel inside an open shadow root on
// <div id="vlibras-app-root">. Its own code watches that element's data-active attribute and opens
// or closes the panel to match, and it saves { isOpen } in localStorage under "@vlibras-widget",
// reopening the panel on the next page load when it was left open. While the avatar is loading the
// panel shows no close button, so a visitor whose avatar never finishes loading cannot close it,
// not even by reloading. components/vlibras-init.tsx adds the portal's own close button on top.
//
// Once the avatar has loaded and the panel is open, VLibras listens for clicks on <body> in the
// capture phase and turns a click on any page button into a Libras translation of its label,
// cancelling the click. The portal's close button therefore takes its clicks on `document`, before
// VLibras sees them. The portal also starts every page load with the panel closed, so the visitor
// sees only the VLibras access button until they choose to open the translator.

export const VLIBRAS_APP_URL = "https://vlibras.gov.br/app"
export const VLIBRAS_ROOT_ID = "vlibras-app-root"
export const VLIBRAS_STORAGE_KEY = "@vlibras-widget"
// Set by the portal when it closes the panel itself; app/globals.css hides the root while present.
export const VLIBRAS_HIDDEN_ATTR = "data-site-hidden"

type PanelElement = {
  hasAttribute(name: string): boolean
  getAttribute(name: string): string | null
}
type ShadowHost = {
  shadowRoot?: { getElementById(id: string): PanelElement | null } | null
  hasAttribute(name: string): boolean
}

/** True while the VLibras panel is on screen. VLibras marks the closed panel (#vlibras-app) inert. */
export function isVLibrasPanelOpen(root: ShadowHost | null | undefined): boolean {
  if (!root || root.hasAttribute(VLIBRAS_HIDDEN_ATTR)) return false
  const panel = root.shadowRoot?.getElementById("vlibras-app")
  return !!panel && !panel.hasAttribute("inert")
}

/**
 * True while the panel fills the screen width (VLibras "Expandir": full screen on phones). Its own
 * close button is on screen then, and the portal's button would cover the player controls.
 */
export function isVLibrasPanelExpanded(root: ShadowHost | null | undefined): boolean {
  const panelClass = root?.shadowRoot?.getElementById("vlibras-app")?.getAttribute("class") ?? ""
  return panelClass.split(/\s+/).includes("w-dvw")
}

/** Whether the portal shows its own close button: panel open and not expanded. */
export function showSiteCloseButton(root: ShadowHost | null | undefined): boolean {
  return isVLibrasPanelOpen(root) && !isVLibrasPanelExpanded(root)
}

/** The saved VLibras state with the panel closed, keeping whatever else VLibras saved. */
export function closedVLibrasState(saved: string | null): string {
  let parsed: { state?: Record<string, unknown>; version?: number } = {}
  try {
    const value: unknown = saved ? JSON.parse(saved) : {}
    if (value && typeof value === "object" && !Array.isArray(value)) parsed = value
  } catch {}
  const state = parsed.state && typeof parsed.state === "object" ? parsed.state : {}
  return JSON.stringify({
    ...parsed,
    state: { ...state, isOpen: false },
    version: parsed.version ?? 1,
  })
}

type ClosableRoot = { setAttribute(name: string, value: string): void }
type KeyValueStorage = Pick<Storage, "getItem" | "setItem">

/**
 * Closes the VLibras panel and keeps it closed after a reload: VLibras closes on data-active="false",
 * the hidden attribute covers a panel that is still loading, and the saved state stops the reopen.
 */
export function closeVLibras(
  root: ClosableRoot | null | undefined,
  storage?: KeyValueStorage | null,
) {
  root?.setAttribute(VLIBRAS_HIDDEN_ATTR, "")
  root?.setAttribute("data-active", "false")
  try {
    storage?.setItem(VLIBRAS_STORAGE_KEY, closedVLibrasState(storage.getItem(VLIBRAS_STORAGE_KEY)))
  } catch {}
}

/** Saves the panel as closed if VLibras would reopen it on this page load; returns whether it did. */
export function startVLibrasClosed(storage?: KeyValueStorage | null): boolean {
  try {
    const saved = storage?.getItem(VLIBRAS_STORAGE_KEY) ?? null
    // The plugin reopens the panel when the saved text includes "isOpen":true.
    if (!saved?.includes('"isOpen":true')) return false
    storage?.setItem(VLIBRAS_STORAGE_KEY, closedVLibrasState(saved))
    return true
  } catch {
    return false
  }
}

type Box = { top: number; left: number; right: number; bottom: number }
type Size = { width: number; height: number }

/** Gap in CSS pixels between the panel and the close button, and between the button and the screen edge. */
export const CLOSE_BUTTON_GAP = 8

/**
 * Where the portal's close button goes: just above the panel, lined up with its right edge, or just
 * below it when there is no room above; always kept inside the viewport.
 */
export function closeButtonPosition(panel: Box, button: Size, viewport: Size) {
  const gap = CLOSE_BUTTON_GAP
  const maxLeft = Math.max(gap, viewport.width - button.width - gap)
  const maxTop = Math.max(gap, viewport.height - button.height - gap)
  const left = Math.min(Math.max(panel.right - button.width, gap), maxLeft)
  const above = panel.top - button.height - gap
  const top = above >= gap ? above : Math.min(panel.bottom + gap, maxTop)
  return { top: Math.round(top), left: Math.round(left) }
}
