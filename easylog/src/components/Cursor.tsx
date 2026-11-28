import { useEffect, useRef } from 'react'
import styles from './Cursor.module.css'

const FOLLOW = 0.3 // share of the remaining distance covered per 60 fps frame
const FRAME_MS = 1000 / 60

export default function Cursor() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // shortcut: decided once on mount, doesn't react to a mouse being plugged in later
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const el = ref.current!
    let x = 0
    let y = 0
    let tx = 0
    let ty = 0
    let seen = false
    let last = performance.now()
    let raf = 0

    const onMove = (e: MouseEvent) => {
      tx = e.clientX
      ty = e.clientY
      if (!seen) {
        seen = true
        x = tx
        y = ty
      }
      el.style.opacity = '1'
    }
    const onOut = (e: MouseEvent) => {
      if (!e.relatedTarget) el.style.opacity = '0'
    }
    const tick = (t: number) => {
      const k = 1 - Math.pow(1 - FOLLOW, (t - last) / FRAME_MS)
      last = t
      x += (tx - x) * k
      y += (ty - y) * k
      el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`
      raf = requestAnimationFrame(tick)
    }

    window.addEventListener('mousemove', onMove)
    document.addEventListener('mouseout', onOut)
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseout', onOut)
    }
  }, [])

  return <div ref={ref} className={styles.cursor} aria-hidden="true" />
}
