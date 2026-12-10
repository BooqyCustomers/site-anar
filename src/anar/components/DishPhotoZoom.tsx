import { useEffect, useId, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { menuImagePosition, menuImageUrl } from '@bookingsystemadvancedorg/site-kit'
import { lockPageScroll } from '../lib/pageScrollLock'
import '../styles/photo-zoom.css'

/**
 * Rättens foto som en liten bild som gästen kan trycka på för att se den större (owner 2026-12-02, cateringformuläret).
 * Samma foto som DishPhoto (nyckeln från Booqy, adressen mot bild-CDN:et, fokuspunkten styr beskärningen), men bilden är en
 * knapp: ett tryck öppnar den i en inbyggd <dialog> (tangentbordsfokus stannar i rutan, Escape stänger, ett tryck var som
 * helst stänger, fokus går tillbaka till bilden, sidan bakom rullar inte).
 *
 * Bilden ligger i rättens kryssruta-etikett, så ett tryck på den får inte bocka i rätten: knappen stoppar etikettens klick,
 * och rutan ritas i <body> (portal), utanför etiketten, så att trycken i den inte når etiketten heller.
 *
 * Saknas foto eller bild-CDN, eller går bilden inte att hämta, visas ingenting (som DishPhoto).
 */

export interface Photo {
  imageKey: string | null
  imageFocus?: { x: number; y: number } | null
}

function PhotoDialog({ src, name, onClose }: { src: string; name: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const captionId = useId()

  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    if (typeof el.showModal === 'function') {
      if (!el.open) el.showModal()
    } else {
      el.setAttribute('open', '')
    }
    // Sidan bakom rullar inte, och står kvar där gästen var när rutan stängs (pageScrollLock.ts).
    return lockPageScroll()
  }, [])

  // close() flyttar fokus tillbaka till bilden och ger en close-händelse som tar bort rutan.
  const close = () => {
    const el = ref.current
    if (el && typeof el.close === 'function' && el.open) el.close()
    else onClose()
  }

  return createPortal(
    <dialog ref={ref} className="photo-dialog" aria-labelledby={captionId} onClose={onClose} onClick={close}>
      <figure className="photo-dialog-figure">
        <img className="photo-dialog-img" src={src} alt="" />
        <figcaption id={captionId} translate="no">
          {name}
        </figcaption>
      </figure>
      <button
        type="button"
        className="photo-dialog-close"
        aria-label="Stäng"
        onClick={(e) => {
          e.stopPropagation()
          close()
        }}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
          <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
    </dialog>,
    document.body,
  )
}

export default function DishPhotoZoom({ item, name, describedBy }: { item: Photo; name: string; describedBy?: string }) {
  const [open, setOpen] = useState(false)
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const src = menuImageUrl(item.imageKey)
  if (!src || src === failedSrc) return null

  const show = (e: MouseEvent) => {
    // Bilden ligger i en etikett: utan detta bockas rätten i när gästen bara vill se bilden.
    e.preventDefault()
    e.stopPropagation()
    setOpen(true)
  }

  return (
    <>
      <button type="button" className="photo-zoom" aria-haspopup="dialog" aria-label="Förstora bilden" aria-describedby={describedBy} onClick={show}>
        <img
          className="dish-photo"
          src={src}
          alt=""
          width={144}
          height={108}
          loading="lazy"
          decoding="async"
          style={{ ['--dish-photo-position' as string]: menuImagePosition(item.imageFocus) }}
          onError={() => setFailedSrc(src)}
        />
        <svg className="photo-zoom-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M15 15l5.5 5.5M10.5 8v5M8 10.5h5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
      {open && <PhotoDialog src={src} name={name} onClose={() => setOpen(false)} />}
    </>
  )
}
