import Konva from 'konva'
import { type RefObject, useEffect, useRef, useState } from 'react'

// When the screen is "phone sized": narrow, or a phone turned sideways.
// App.css uses the same rule twice (search for "Phones"), so keep them in step.
export const PHONE_QUERY = '(max-width: 760px), (max-height: 500px) and (pointer: coarse)'

// True while a CSS media query matches, and updates when it stops (or
// starts) matching, for example when you turn the phone or resize the window.
export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const list = window.matchMedia(query)
    const update = () => setMatches(list.matches)
    update()
    list.addEventListener('change', update)
    return () => list.removeEventListener('change', update)
  }, [query])
  return matches
}

export function usePhone() {
  return useMediaQuery(PHONE_QUERY)
}

// Two-finger pinch on the workspace zooms the canvas. `onZoom` gets how much
// bigger (more than 1) or smaller (less than 1) to make it, each time the
// fingers move. `watch` is anything that changes when the workspace is
// swapped for a new one (like the current tab), so the listeners move too.
//
// Normally the browser would zoom the whole page instead. The listeners are
// added with `passive: false` so `preventDefault()` is allowed to stop that.
export function usePinchZoom(ref: RefObject<HTMLElement | null>, onZoom: (factor: number) => void, watch?: unknown) {
  // Kept in a ref, so the listeners always call the newest function without
  // being removed and added again on every render.
  const onZoomRef = useRef(onZoom)
  useEffect(() => {
    onZoomRef.current = onZoom
  })

  useEffect(() => {
    const box = ref.current
    if (!box) return
    let lastDistance = 0

    const distance = (e: TouchEvent) => {
      const [a, b] = [e.touches[0], e.touches[1]]
      return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
    }

    const start = (e: TouchEvent) => {
      if (e.touches.length !== 2) return
      lastDistance = distance(e)
      // The first finger may have started dragging an element. A pinch
      // is a zoom, so let go of it.
      for (const stage of Konva.stages) {
        for (const node of stage.find((n: Konva.Node) => n.isDragging())) node.stopDrag()
      }
    }

    const move = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !lastDistance) return
      e.preventDefault()
      const now = distance(e)
      onZoomRef.current(now / lastDistance)
      lastDistance = now
    }

    const end = (e: TouchEvent) => {
      if (e.touches.length < 2) lastDistance = 0
    }

    // "capture" means we hear about the touch before Konva does.
    box.addEventListener('touchstart', start, { capture: true, passive: true })
    box.addEventListener('touchmove', move, { capture: true, passive: false })
    box.addEventListener('touchend', end, { capture: true })
    box.addEventListener('touchcancel', end, { capture: true })
    return () => {
      box.removeEventListener('touchstart', start, { capture: true })
      box.removeEventListener('touchmove', move, { capture: true })
      box.removeEventListener('touchend', end, { capture: true })
      box.removeEventListener('touchcancel', end, { capture: true })
    }
  }, [ref, watch])
}

// Runs `fit` whenever `key` changes (only while `enabled` is true), after
// the page has had a moment to lay itself out. Used to zoom the card to fit
// the space that's left, for example when a panel slides up on a phone.
export function useFitWhen(enabled: boolean, key: string, fit: () => void) {
  const fitRef = useRef(fit)
  useEffect(() => {
    fitRef.current = fit
  })
  useEffect(() => {
    if (!enabled) return
    const frame = requestAnimationFrame(() => fitRef.current())
    return () => cancelAnimationFrame(frame)
  }, [enabled, key])
}
