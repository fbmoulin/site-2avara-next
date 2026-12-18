import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { renderToStaticMarkup } from "react-dom/server"
import { VLibrasInit } from "../components/vlibras-init"
import {
  VLIBRAS_HIDDEN_ATTR,
  VLIBRAS_STORAGE_KEY,
  closeVLibras,
  closedVLibrasState,
  isVLibrasPanelExpanded,
  isVLibrasPanelOpen,
  showSiteCloseButton,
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
