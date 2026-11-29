import { PlayCircle } from "lucide-react"
import { ZoomTutorialVideo } from "@/components/landing/zoom-tutorial-video"
import { SERVICES, ZOOM_TUTORIAL_ANCHOR } from "@/lib/constants"

const HEARINGS_SERVICE = SERVICES.find((service) => service.tutorialVideo)

/**
 * The Zoom hearing tutorial, open on the home page with no click (decision of 29/11/2026), between
 * the judge section and the services. The same video stays in the "Audiências Virtuais" card.
 * preload="none" keeps the page light: only the poster loads until the visitor presses play.
 */
export function ZoomTutorialHighlight() {
  const video = HEARINGS_SERVICE?.tutorialVideo
  if (!video) return null

  return (
    <section
      id={ZOOM_TUTORIAL_ANCHOR}
      aria-labelledby="tutorial-zoom-heading"
      className="border-y-4 border-amber-500 bg-amber-50 px-4 py-14"
    >
      <div className="mx-auto max-w-3xl">
        <p className="mb-2 flex items-center justify-center gap-2 text-sm font-semibold tracking-wider text-amber-800 uppercase">
          <PlayCircle className="size-5" aria-hidden="true" />
          Vídeo de 2 minutos
        </p>
        <h2
          id="tutorial-zoom-heading"
          className="text-center text-3xl font-bold text-slate-900 md:text-4xl"
        >
          Vai participar de audiência pelo Zoom?
        </h2>
        <p className="mt-3 text-center text-slate-700">
          Veja como instalar o aplicativo, entrar na sala e se preparar para a audiência.
        </p>

        <figure className="mt-8">
          <ZoomTutorialVideo
            video={video}
            labelledBy="tutorial-zoom-heading"
            describedBy="tutorial-zoom-desc"
          />
          <figcaption id="tutorial-zoom-desc" className="mt-3 text-center text-sm text-slate-700">
            {video.description}
          </figcaption>
        </figure>

        <p className="mt-6 text-center">
          <a
            href="#servicos"
            className="font-medium text-amber-900 underline underline-offset-4 hover:no-underline"
          >
            Prefere ler? Veja o passo a passo e os links do Zoom em Serviços
          </a>
        </p>
      </div>
    </section>
  )
}
