import { Navbar } from "@/components/navbar"
import { Footer } from "@/components/footer"
import { AccessibilityBar } from "@/components/accessibility-bar"
import { Chatbot } from "@/components/chatbot"
import { LoggerInit } from "@/components/logger-init"
import { VLibrasInit } from "@/components/vlibras-init"
import { WebAnalytics } from "@/components/web-analytics"

// Public pages: accessibility bar, informative guide and VLibras. The admin group never renders these.
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col pt-11 md:pt-9">
      <AccessibilityBar />
      <Navbar />
      {/* The only <main> of every public page; target of the "Ir para conteúdo" link (R2.5). */}
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>
      <Footer />

      <LoggerInit />
      <WebAnalytics />
      <Chatbot />

      {/* VLibras: the official plugin builds its own markup; this adds the size and the close button. */}
      <VLibrasInit />
    </div>
  )
}
