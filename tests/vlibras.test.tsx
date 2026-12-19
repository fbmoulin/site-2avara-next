import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { renderToStaticMarkup } from "react-dom/server"
import { VLibrasInit } from "../components/vlibras-init"
import {
  CLOSE_BUTTON_GAP,
  VLIBRAS_HIDDEN_ATTR,
  VLIBRAS_STORAGE_KEY,
  closeButtonPosition,
  closeVLibras,
  closedVLibrasState,
  isVLibrasPanelExpanded,
  isVLibrasPanelOpen,
  showSiteCloseButton,
  startVLibrasClosed,
} from "../lib/vlibras"

function fakeRoot(
  panel: { inert: boolean; className?: string } | null,
  attrs: Record<string, string> = {},
) {
  return {
    attrs,
    hasAttribute: (name: string) => name in attrs,
    setAttribute(name: string, value: string) {
      attrs[name] = value
    },
    shadowRoot: {
      getElementById: (id: string) =>
        id === "vlibras-app" && panel
          ? {
              hasAttribute: (name: string) => name === "inert" && panel.inert,
              getAttribute: (name: string) => (name === "class" ? (panel.className ?? null) : null),
            }
          : null,
    },
  }
}

function fakeStorage(initial: Record<string, string> = {}) {
  const data = { ...initial }
  return {
    data,
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value
    },
  }
}

describe("VLibras panel", () => {
  test("open only while the panel exists, is not inert and was not hidden by the portal", () => {
    expect(isVLibrasPanelOpen(null)).toBe(false)
    expect(isVLibrasPanelOpen(fakeRoot(null))).toBe(false)
    expect(isVLibrasPanelOpen(fakeRoot({ inert: true }))).toBe(false)
    expect(isVLibrasPanelOpen(fakeRoot({ inert: false }))).toBe(true)
    expect(isVLibrasPanelOpen(fakeRoot({ inert: false }, { [VLIBRAS_HIDDEN_ATTR]: "" }))).toBe(
      false,
    )
  })

  test("the portal button hides while the panel is expanded, where VLibras shows its own close", () => {
    const compact = fakeRoot({ inert: false, className: "fixed z-2147483647 top-1/2 right-2" })
    const expanded = fakeRoot({ inert: false, className: "fixed w-dvw max-w-dvw mobile:inset-0" })
    expect(isVLibrasPanelExpanded(compact)).toBe(false)
    expect(isVLibrasPanelExpanded(expanded)).toBe(true)
    // "max-w-dvw" alone is not the expanded class.
    expect(isVLibrasPanelExpanded(fakeRoot({ inert: false, className: "max-w-dvw" }))).toBe(false)
    expect(showSiteCloseButton(compact)).toBe(true)
    expect(showSiteCloseButton(expanded)).toBe(false)
    expect(showSiteCloseButton(fakeRoot({ inert: true, className: "top-1/2" }))).toBe(false)
  })

  test("closing tells VLibras, hides a panel that is still loading and saves isOpen false", () => {
    const root = fakeRoot({ inert: false }, { "data-active": "true" })
    const storage = fakeStorage({
      [VLIBRAS_STORAGE_KEY]: JSON.stringify({ state: { isOpen: true, opacity: 0.5 }, version: 1 }),
    })
    closeVLibras(root, storage)
    expect(root.attrs["data-active"]).toBe("false")
    expect(VLIBRAS_HIDDEN_ATTR in root.attrs).toBe(true)
    const saved = storage.data[VLIBRAS_STORAGE_KEY]
    expect(JSON.parse(saved)).toEqual({ state: { isOpen: false, opacity: 0.5 }, version: 1 })
    // The plugin reopens on load only when the saved text contains "isOpen":true.
    expect(saved.includes('"isOpen":true')).toBe(false)
  })

  test("the saved state is rebuilt when it is missing or not JSON", () => {
    for (const saved of [null, "", "not json", "[]", "null"]) {
      expect(JSON.parse(closedVLibrasState(saved))).toEqual({
        state: { isOpen: false },
        version: 1,
      })
    }
  })

  test("closing still works without storage", () => {
    const root = fakeRoot({ inert: false })
    expect(() => closeVLibras(root, null)).not.toThrow()
    const throwing = {
      getItem: () => {
        throw new Error("blocked")
      },
      setItem: () => {},
    }
    expect(() => closeVLibras(root, throwing)).not.toThrow()
    expect(root.attrs["data-active"]).toBe("false")
  })

  test("the close button is not in the server HTML (it appears only with the panel open)", () => {
    expect(renderToStaticMarkup(<VLibrasInit />)).toBe("")
  })

  test("the page styles make the panel smaller and keep the close button above it", () => {
    const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8")
    expect(css).toContain("#vlibras-app-root {")
    expect(css).toContain("--widget-width: 216px")
    expect(css).toContain("--player-height: 272px")
    expect(css).toContain("z-index: 2147483646 !important")
    expect(css).toContain(`#vlibras-app-root[${VLIBRAS_HIDDEN_ATTR}]`)
  })
})

describe("VLibras start and close button placement", () => {
  test("a panel left open is saved as closed before the plugin loads", () => {
    const storage = fakeStorage({
      [VLIBRAS_STORAGE_KEY]: JSON.stringify({ state: { isOpen: true, opacity: 0.5 }, version: 1 }),
    })
    expect(startVLibrasClosed(storage)).toBe(true)
    expect(JSON.parse(storage.data[VLIBRAS_STORAGE_KEY])).toEqual({
      state: { isOpen: false, opacity: 0.5 },
      version: 1,
    })
  })

  test("nothing is written when the panel was already closed or never opened", () => {
    const closed = fakeStorage({
      [VLIBRAS_STORAGE_KEY]: JSON.stringify({ state: { isOpen: false }, version: 1 }),
    })
    const before = closed.data[VLIBRAS_STORAGE_KEY]
    expect(startVLibrasClosed(closed)).toBe(false)
    expect(closed.data[VLIBRAS_STORAGE_KEY]).toBe(before)
    const empty = fakeStorage()
    expect(startVLibrasClosed(empty)).toBe(false)
    expect(VLIBRAS_STORAGE_KEY in empty.data).toBe(false)
    expect(startVLibrasClosed(null)).toBe(false)
    const blocked = {
      getItem: () => {
        throw new Error("blocked")
      },
      setItem: () => {},
    }
    expect(startVLibrasClosed(blocked)).toBe(false)
  })

  const viewport = { width: 390, height: 844 }
  const button = { width: 130, height: 44 }

  test("the close button goes just above the panel, on its right edge", () => {
    const panel = { top: 240, bottom: 560, left: 166, right: 382 }
    expect(closeButtonPosition(panel, button, viewport)).toEqual({
      top: 240 - 44 - CLOSE_BUTTON_GAP,
      left: 382 - 130,
    })
  })

  test("with no room above, the button goes just below the panel", () => {
    const panel = { top: 20, bottom: 400, left: 166, right: 382 }
    expect(closeButtonPosition(panel, button, viewport)).toEqual({
      top: 400 + CLOSE_BUTTON_GAP,
      left: 252,
    })
  })

  test("the button stays inside the screen", () => {
    const panel = { top: 4, bottom: 840, left: -300, right: 60 }
    const { top, left } = closeButtonPosition(panel, button, viewport)
    expect(left).toBe(CLOSE_BUTTON_GAP)
    expect(top).toBe(viewport.height - button.height - CLOSE_BUTTON_GAP)
  })
})
