"use client"

import { useRef } from "react"
import { trackZoomTutorialPlay } from "@/lib/analytics"
import type { TutorialVideo } from "@/lib/constants"

/** The Zoom tutorial player of the home section; sends one event on the first play (R3.8). */
export function ZoomTutorialVideo({
  video,
  labelledBy,
  describedBy,
}: {
  video: TutorialVideo
  labelledBy: string
  describedBy: string
}) {
  const tracked = useRef(false)
  return (
    <video
      controls
      playsInline
      preload="none"
      poster={video.poster}
      onPlay={() => {
        if (tracked.current) return
        tracked.current = true
        trackZoomTutorialPlay()
      }}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className="aspect-video w-full rounded-xl bg-black shadow-lg ring-1 ring-amber-200"
    >
      <source src={video.src} type="video/mp4" />
      Seu navegador não reproduz vídeos.{" "}
      <a href={video.src} className="underline">
        Baixe o vídeo
      </a>
      .
    </video>
  )
}
