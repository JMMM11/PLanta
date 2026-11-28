import { useEffect, useRef, type RefObject } from 'react'
import styles from './LogCanvas.module.css'

const MAX_DPR = 2
const BRUSH_RADIUS = 240 // design px
const BRUSH_FADE = 1.1 // s, e-folding time of a stamp
const STAMP_SPACING = 0.12 // x radius of travel between stamps
const MOVE_STRENGTH = 0.5
const REST_STRENGTH = 0.25
const REST_INTERVAL = 0.05 // s
const MIN_ALPHA = 0.004
const MASK_SCALE = 0.5

export type Intro = { zoom: number; pixel: number } // pixel = log2(block size in CSS px)

type Props = {
  bare: ImageBitmap | null
  moss: ImageBitmap | null
  intro: RefObject<Intro>
}

type Stamp = { x: number; y: number; strength: number; born: number }
type Rect = { x: number; y: number; w: number; h: number }

const make = () => {
  const canvas = document.createElement('canvas')
  return [canvas, canvas.getContext('2d')!] as const
}

export default function LogCanvas({ bare, moss, intro }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const clipRef = useRef<HTMLDivElement>(null)
  const imageRef = useRef<HTMLDivElement>(null)
  const probeRef = useRef<HTMLDivElement>(null)
  const images = useRef({ bare, moss })

  useEffect(() => {
    images.current = { bare, moss }
  }, [bare, moss])

  useEffect(() => {
    const canvas = canvasRef.current!
    const clipEl = clipRef.current!
    const imageEl = imageRef.current!
    const probeEl = probeRef.current!
    const hero = canvas.parentElement!
    const ctx = canvas.getContext('2d')!
    const [layer, layerCtx] = make()
    const [mask, maskCtx] = make()
    const [small, smallCtx] = make()
    const [brush, brushCtx] = make()
    const touch = matchMedia('(hover: none)')

    let dpr = 1
    let heroX = 0
    let heroY = 0
    let heroW = 0
    let heroH = 0
    let unit = 0
    let r = 0
    let clip: Rect = { x: 0, y: 0, w: 0, h: 0 }
    let box: Rect = { x: 0, y: 0, w: 0, h: 0 }

    const relative = (el: Element): Rect => {
      const b = el.getBoundingClientRect()
      return { x: b.left - heroX, y: b.top - heroY, w: b.width, h: b.height }
    }

    const measure = () => {
      const h = hero.getBoundingClientRect()
      heroX = h.left
      heroY = h.top
      heroW = h.width
      heroH = h.height
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
      canvas.width = layer.width = Math.round(heroW * dpr)
      canvas.height = layer.height = Math.round(heroH * dpr)
      mask.width = Math.round(heroW * MASK_SCALE)
      mask.height = Math.round(heroH * MASK_SCALE)
      unit = probeEl.getBoundingClientRect().width / 100
      clip = relative(clipEl)
      box = relative(imageEl)

      r = Math.max(1, Math.round(BRUSH_RADIUS * unit * MASK_SCALE))
      brush.width = brush.height = 2 * r
      const g = brushCtx.createRadialGradient(r, r, 0, r, r, r)
      g.addColorStop(0, 'rgba(0,0,0,1)')
      g.addColorStop(0.45, 'rgba(0,0,0,0.85)')
      g.addColorStop(1, 'rgba(0,0,0,0)')
      brushCtx.fillStyle = g
      brushCtx.fillRect(0, 0, 2 * r, 2 * r)
    }

    const ro = new ResizeObserver(measure)
    ro.observe(hero)
    measure()

    // pointer, in CSS px relative to the hero
    let stamps: Stamp[] = []
    let inside = false
    let moved = false
    let px = 0
    let py = 0
    let lastX = 0
    let lastY = 0
    let travel = 0
    let lastMove = 0
    let restNext = 0

    const onMove = (e: MouseEvent) => {
      px = e.clientX - heroX
      py = e.clientY - heroY
      if (!inside) {
        inside = true // new path from where it enters
        lastX = px
        lastY = py
        travel = 0
      }
      moved = true
      lastMove = performance.now() / 1000
    }
    const onOut = (e: MouseEvent) => {
      if (!e.relatedTarget) inside = false
    }
    window.addEventListener('mousemove', onMove)
    document.addEventListener('mouseout', onOut)

    const addStamps = (now: number) => {
      if (!inside) return
      const step = BRUSH_RADIUS * unit * STAMP_SPACING
      if (moved && step > 0) {
        const dx = px - lastX
        const dy = py - lastY
        const dist = Math.hypot(dx, dy)
        if (dist > 0) {
          for (let d = step - travel; d <= dist; d += step) {
            stamps.push({ x: lastX + (dx * d) / dist, y: lastY + (dy * d) / dist, strength: MOVE_STRENGTH, born: now })
          }
          travel = (travel + dist) % step
          lastX = px
          lastY = py
        }
        moved = false
      }
      if (now - lastMove >= REST_INTERVAL) {
        if (restNext < lastMove + REST_INTERVAL) restNext = lastMove + REST_INTERVAL
        if (now - restNext > 1) restNext = now // back from a hidden tab: don't backfill
        for (; restNext <= now; restNext += REST_INTERVAL) {
          stamps.push({ x: px, y: py, strength: REST_STRENGTH, born: restNext })
        }
      }
    }

    const drawMask = (now: number) => {
      maskCtx.clearRect(0, 0, mask.width, mask.height)
      stamps = stamps.filter((s) => {
        const a = s.strength * Math.exp(-(now - s.born) / BRUSH_FADE)
        if (a < MIN_ALPHA) return false
        maskCtx.globalAlpha = a
        maskCtx.drawImage(brush, s.x * MASK_SCALE - r, s.y * MASK_SCALE - r)
        return true
      })
      maskCtx.globalAlpha = 1
    }

    let raf = 0
    const frame = () => {
      raf = requestAnimationFrame(frame)
      if (!canvas.width || !canvas.height || !mask.width || !mask.height) return
      const now = performance.now() / 1000
      addStamps(now)
      drawMask(now)

      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const { bare, moss } = images.current
      if (!bare || !moss) return

      const { zoom, pixel } = intro.current
      const w = box.w * zoom
      const h = box.h * zoom
      const x0 = box.x + box.w / 2 - w / 2
      const y0 = box.y + box.h / 2 - h / 2
      const fullMoss = touch.matches

      if (!fullMoss) {
        layerCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
        layerCtx.clearRect(0, 0, heroW, heroH)
        layerCtx.drawImage(moss, x0, y0, w, h)
        layerCtx.globalCompositeOperation = 'destination-in'
        layerCtx.drawImage(mask, 0, 0, heroW, heroH)
        layerCtx.globalCompositeOperation = 'source-over'
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.save()
      ctx.beginPath()
      ctx.rect(clip.x, clip.y, clip.w, clip.h)
      ctx.clip()
      ctx.drawImage(bare, x0, y0, w, h)
      if (fullMoss) {
        ctx.drawImage(moss, x0, y0, w, h)
      } else {
        ctx.setTransform(1, 0, 0, 1, 0, 0) // the layer is already at device size
        ctx.drawImage(layer, 0, 0)
      }
      ctx.restore()

      const block = 2 ** pixel
      if (block > 1.001) {
        const k = 1 / (block * dpr) // device px -> block grid
        const sw = Math.ceil(canvas.width * k)
        const sh = Math.ceil(canvas.height * k)
        if (small.width !== sw || small.height !== sh) {
          small.width = sw
          small.height = sh
        }
        smallCtx.clearRect(0, 0, sw, sh)
        smallCtx.imageSmoothingQuality = 'high'
        smallCtx.drawImage(canvas, 0, 0, canvas.width * k, canvas.height * k)
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.save()
        ctx.beginPath()
        ctx.rect(clip.x * dpr, clip.y * dpr, clip.w * dpr, clip.h * dpr)
        ctx.clip()
        ctx.imageSmoothingEnabled = false
        ctx.drawImage(small, 0, 0, sw / k, sh / k)
        ctx.restore()
      }
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseout', onOut)
    }
  }, [intro])

  return (
    <>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
      <div ref={clipRef} className={styles.clip}>
        <div ref={imageRef} className={styles.image} />
      </div>
      <div ref={probeRef} className={styles.probe} />
    </>
  )
}
