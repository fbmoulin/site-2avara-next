"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { X } from "lucide-react"
import {
  VLIBRAS_APP_URL,
  VLIBRAS_HIDDEN_ATTR,
  VLIBRAS_ROOT_ID,
  closeButtonPosition,
  closeVLibras,
  showSiteCloseButton,
  startVLibrasClosed,
} from "@/lib/vlibras"

type VLibrasGlobal = { VLibras?: { Widget?: new (rootPath: string) => unknown } }

const PLUGIN_SCRIPT_ID = "vlibras-plugin-script"

function vlibrasRoot() {
  return document.getElementById(VLIBRAS_ROOT_ID)
}

function vlibrasPanel() {
  return vlibrasRoot()?.shadowRoot?.getElementById("vlibras-app") ?? null
}

function safeLocalStorage() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/**
 * Loads the official VLibras widget closed (only its access button shows) and adds the portal's
 * close button, placed against the panel while it is open. The panel size comes from
 * app/globals.css (#vlibras-app-root).
 */
export function VLibrasInit() {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const observers: MutationObserver[] = []
    let watchedRoot: HTMLElement | null = null

    const sync = () => setOpen(showSiteCloseButton(vlibrasRoot()))

    const watch = (root: HTMLElement) => {
      if (watchedRoot === root) return
      watchedRoot = root
      // The access button sets data-active="true": reopening clears the portal's hidden state.
      const rootObserver = new MutationObserver(() => {
        if (root.getAttribute("data-active") === "true") root.removeAttribute(VLIBRAS_HIDDEN_ATTR)
        sync()
      })
      rootObserver.observe(root, {
        attributes: true,
        attributeFilter: ["data-active", VLIBRAS_HIDDEN_ATTR],
      })
      observers.push(rootObserver)
      if (root.shadowRoot) {
        const panelObserver = new MutationObserver(sync)
        panelObserver.observe(root.shadowRoot, {
          subtree: true,
          childList: true,
          attributes: true,
          // inert: opened or closed; class: expanded to full screen or back.
          attributeFilter: ["inert", "class"],
        })
        observers.push(panelObserver)
      }
      sync()
    }

    // VLibras appends its root to <body> once the visitor opens it.
    const bodyObserver = new MutationObserver(() => {
      const root = vlibrasRoot()
      if (root?.shadowRoot) watch(root)
    })
    bodyObserver.observe(document.body, { childList: true })
    observers.push(bodyObserver)

    // One plugin script per page, also when React runs this effect twice (Strict Mode, remounts).
    if (!document.getElementById(PLUGIN_SCRIPT_ID)) {
      // Every page load starts closed: the plugin reads this before it decides to open the panel.
      startVLibrasClosed(safeLocalStorage())
      const script = document.createElement("script")
      script.id = PLUGIN_SCRIPT_ID
      script.src = `${VLIBRAS_APP_URL}/vlibras-plugin.js`
      script.async = true
      script.onload = () => {
        const { VLibras } = window as unknown as VLibrasGlobal
        if (VLibras?.Widget) new VLibras.Widget(VLIBRAS_APP_URL)
      }
      document.body.appendChild(script)
    }
    const existingRoot = vlibrasRoot()
    if (existingRoot?.shadowRoot) watch(existingRoot)

    return () => observers.forEach((observer) => observer.disconnect())
  }, [])

  const close = useCallback(() => {
    closeVLibras(vlibrasRoot(), safeLocalStorage())
    setOpen(false)
    // Give keyboard users their place back: the VLibras access button that reopens the panel.
    const access = document.getElementById("vlibras-access-wrapper")?.shadowRoot
    access?.getElementById("vlibras-button")?.focus()
  }, [])

  // VLibras cancels clicks on page buttons (to sign their labels) from a capture listener on
  // <body>. Taking the click on `document` runs first, so the close button always closes.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const button = buttonRef.current
      if (!button || !(event.target instanceof Node) || !button.contains(event.target)) return
      event.preventDefault()
      event.stopImmediatePropagation()
      close()
    }
    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
  }, [close])

  // Keep the button against the panel while it slides in, is dragged, or the screen turns.
  useEffect(() => {
    if (!open) return
    let frame = 0
    const place = () => {
      const button = buttonRef.current
      const panel = vlibrasPanel()
      if (button && panel) {
        const { top, left } = closeButtonPosition(
          panel.getBoundingClientRect(),
          button.getBoundingClientRect(),
          { width: window.innerWidth, height: window.innerHeight },
        )
        button.style.top = `${top}px`
        button.style.left = `${left}px`
        button.style.visibility = "visible"
      }
      frame = requestAnimationFrame(place)
    }
    place()
    return () => cancelAnimationFrame(frame)
  }, [open])

  if (!open) return null

  return (
    <button
      ref={buttonRef}
      type="button"
      style={{ visibility: "hidden", top: 0, left: 0 }}
      className="vlibras-ignore vlibras-links fixed z-[2147483647] flex min-h-11 items-center gap-1.5 rounded-full border border-white/40 bg-slate-900 px-4 text-sm font-semibold text-white shadow-lg outline-offset-2 hover:bg-slate-800 focus-visible:outline-3 focus-visible:outline-amber-500"
    >
      <X aria-hidden="true" className="pointer-events-none size-4" />
      Fechar Libras
    </button>
  )
}
