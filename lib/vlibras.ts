// VLibras 7 helpers (no React, no Next imports, so tests can load them).
//
// VLibras 7 (vlibras.gov.br/app/vlibras-plugin.js) draws its panel inside an open shadow root on
// <div id="vlibras-app-root">. Its own code watches that element's data-active attribute and opens
// or closes the panel to match, and it saves { isOpen } in localStorage under "@vlibras-widget",
// reopening the panel on the next page load when it was left open. While the avatar is loading the
// panel shows no close button, so a visitor whose avatar never finishes loading cannot close it,
// not even by reloading. components/vlibras-init.tsx adds the portal's own close button on top.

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
