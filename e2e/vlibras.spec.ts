import { expect, test, type Page } from "@playwright/test"

// A stand-in for vlibras.gov.br/app/vlibras-plugin.js that keeps what matters here: the panel lives
// in a shadow root on #vlibras-app-root, follows data-active, reopens on load when the saved state
// says "isOpen":true, and (like VLibras once the avatar has loaded) cancels clicks on page buttons
// from a capture listener on <body> to sign their labels.
const FAKE_PLUGIN = `(() => {
  window.VLibras = { Widget: function () {
    const open = () => {
      let root = document.getElementById("vlibras-app-root");
      if (!root) {
        root = document.createElement("div");
        root.id = "vlibras-app-root";
        const shadow = root.attachShadow({ mode: "open" });
        shadow.innerHTML = '<div id="vlibras-app" style="position:fixed;right:8px;top:240px;width:216px;height:320px;background:#ddd"></div>';
        document.body.appendChild(root);
        new MutationObserver(() => {
          const panel = shadow.getElementById("vlibras-app");
          if (root.dataset.active === "true") panel.removeAttribute("inert");
          else panel.setAttribute("inert", "");
        }).observe(root, { attributes: true, attributeFilter: ["data-active"] });
        document.body.addEventListener("click", (event) => {
          if (event.target instanceof Element && event.target.closest("button")) {
            event.preventDefault();
            event.stopPropagation();
            window.__vlibrasSigned = (window.__vlibrasSigned || 0) + 1;
          }
        }, true);
      }
      root.dataset.active = "true";
    };
    window.__openVLibras = open;
    try { if (localStorage["@vlibras-widget"]?.includes('"isOpen":true')) open(); } catch {}
  } };
})();`

type FakeWindow = { __openVLibras?: () => void; __vlibrasSigned?: number }

async function useFakePlugin(page: Page) {
  await page.route("https://vlibras.gov.br/app/vlibras-plugin.js", (route) =>
    route.fulfill({ contentType: "application/javascript", body: FAKE_PLUGIN }),
  )
}

async function waitForPlugin(page: Page) {
  await page.waitForFunction(() => typeof (window as FakeWindow).__openVLibras === "function")
}

const savedState = (page: Page) => page.evaluate(() => localStorage.getItem("@vlibras-widget"))

test("the translator starts closed even when it was left open before", async ({ page }) => {
  await useFakePlugin(page)
  await page.addInitScript(() => {
    localStorage.setItem(
      "@vlibras-widget",
      JSON.stringify({ state: { isOpen: true, opacity: 1 }, version: 1 }),
    )
  })
  await page.goto("/")
  await waitForPlugin(page)
  await expect(page.locator("#vlibras-app-root")).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Fechar Libras" })).toHaveCount(0)
  expect(await savedState(page)).toContain('"isOpen":false')
})

test("the close button sits against the panel and closes it although VLibras cancels clicks", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await useFakePlugin(page)
  await page.goto("/")
  await waitForPlugin(page)
  await page.evaluate(() => (window as FakeWindow).__openVLibras?.())

  const close = page.getByRole("button", { name: "Fechar Libras" })
  await expect(close).toBeVisible()
  const panel = await page.evaluate(() => {
    const rect = document
      .getElementById("vlibras-app-root")!
      .shadowRoot!.getElementById("vlibras-app")!
      .getBoundingClientRect()
    return { top: rect.top, right: rect.right }
  })
  const box = (await close.boundingBox())!
  // Right above the panel, lined up with its right edge.
  expect(Math.abs(box.x + box.width - panel.right)).toBeLessThanOrEqual(1)
  const gap = panel.top - (box.y + box.height)
  expect(gap).toBeGreaterThanOrEqual(0)
  expect(gap).toBeLessThanOrEqual(12)

  await close.click()
  await expect(close).toHaveCount(0)
  await expect(page.locator("#vlibras-app-root")).toBeHidden()
  expect(await page.evaluate(() => (window as FakeWindow).__vlibrasSigned ?? 0)).toBe(0)
  expect(await savedState(page)).toContain('"isOpen":false')
})
