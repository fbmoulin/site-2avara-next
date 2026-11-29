import { CalendarDays, ExternalLink, MessageSquare, Search, Video } from "lucide-react"
import { HomeShortcutLink } from "@/components/landing/home-shortcut-link"
import type { HomeShortcut } from "@/lib/analytics"
import { PROCESS_LOOKUP_URL, ZOOM_TUTORIAL_ANCHOR } from "@/lib/constants"

type Shortcut = {
  id: HomeShortcut
  title: string
  description: string
  href: string
  icon: typeof Video
  external?: boolean
}

// The four home shortcuts (SPEC-PORTAL-001 R3.7), in the order of the approved proposal.
export const HOME_SHORTCUT_LINKS: readonly Shortcut[] = [
  {
    id: "tenho_audiencia",
    title: "Tenho audiência",
    description: "Como entrar pelo Zoom",
    href: `/#${ZOOM_TUTORIAL_ANCHOR}`,
    icon: Video,
  },
  {
    id: "consultar_processo",
    title: "Consultar processo",
    description: "Portal de Serviços do PDPJ",
    href: PROCESS_LOOKUP_URL,
    icon: Search,
    external: true,
  },
  {
    id: "pauta_da_semana",
    title: "Pauta da semana",
    description: "Horários das audiências",
    href: "/pauta",
    icon: CalendarDays,
  },
  {
    id: "falar_com_a_vara",
    title: "Falar com a vara",
    description: "Balcão Virtual, telefone e e-mail",
    href: "/#contato",
    icon: MessageSquare,
  },
]

// The last word never breaks ("e-mail") and keeps the new-tab icon on its line.
function Description({ text, external }: { text: string; external?: boolean }) {
  const words = text.split(" ")
  const last = words.pop()
  return (
    <>
      {words.length > 0 && `${words.join(" ")} `}
      <span className="whitespace-nowrap">
        {last}
        {external && (
          <ExternalLink
            aria-hidden="true"
            className="ml-1 inline size-3.5 align-[-2px] lg:size-4"
          />
        )}
      </span>
    </>
  )
}

// Second section of the home page, right after the hero and before the judge section (decision of
// 29/11/2026). Rendered in the server HTML, without ScrollReveal or entrance animation (R2.3); only
// the shortcut links are client components, for the analytics event (R3.8).
export function HomeShortcuts({ notice }: { notice: string | null }) {
  return (
    <section id="atalhos" aria-labelledby="atalhos-heading" className="bg-muted px-4 py-14 md:py-16">
      <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-6 md:gap-8">
        <div className="flex flex-col gap-2 text-center">
          <h2 id="atalhos-heading" className="text-3xl font-bold text-foreground md:text-4xl">
            Como podemos ajudar?
          </h2>
          <p className="text-base text-slate-700 md:text-lg dark:text-slate-300">
            Escolha o que você precisa resolver hoje.
          </p>
        </div>

        <nav aria-label="Atalhos">
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            {HOME_SHORTCUT_LINKS.map((shortcut) => {
              const Icon = shortcut.icon
              return (
                <li key={shortcut.id}>
                  <HomeShortcutLink
                    shortcut={shortcut.id}
                    href={shortcut.href}
                    external={shortcut.external}
                  >
                    <span
                      aria-hidden="true"
                      className="flex size-11 shrink-0 items-center justify-center rounded-[10px] bg-amber-500 text-slate-900"
                    >
                      <Icon className="size-[22px]" strokeWidth={2} />
                    </span>
                    <span className="text-[17px] leading-snug font-bold lg:text-xl">
                      {shortcut.title}
                    </span>
                    <span className="text-[13px] leading-[1.35] text-muted-foreground lg:text-[15px]">
                      <Description text={shortcut.description} external={shortcut.external} />
                    </span>
                  </HomeShortcutLink>
                </li>
              )
            })}
          </ul>
        </nav>

        {notice && (
          <p className="mx-auto rounded-[10px] border border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm font-semibold text-slate-900 md:text-[15px]">
            {notice}
          </p>
        )}
      </div>
    </section>
  )
}
