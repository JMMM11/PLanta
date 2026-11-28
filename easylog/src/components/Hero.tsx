import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { loadImages } from '../lib/loadImages'
import LogCanvas, { type Intro } from './LogCanvas'
import Nav from './Nav'
import styles from './Hero.module.css'

const IMAGE_URLS = [
  'https://assets.uberdesigner.ai/easylog/log-bare.webp',
  'https://assets.uberdesigner.ai/easylog/log-moss.webp',
]
const FONTS = ['italic 400 1em "Instrument Serif"', '400 1em "Instrument Sans"', '500 1em "Instrument Sans"']

// M1 preloader
const PROGRESS_SCALE = 0.9
const FOLLOW_DURATION = 0.4
const COUNTER_DURATION = 0.8
const ZOOM_FROM = 2.6
const ZOOM_DURATION = 0.9
const BLOCK_FROM = 64 // CSS px
const PIXEL_DURATION = 1.0
const COUNTER_FADE_AT = 0.85
const COUNTER_FADE_DURATION = 0.4

// M2 reveals
const NAV_AT = 1.0
const NAV_DURATION = 0.5
const NAV_BLUR = 8
const HEADLINE_AT = 1.3
const CHAR_DURATION = 0.8
const CHAR_BLUR = 18
const CHAR_SHIFT = -30 // xPercent
const CHAR_STAGGER = 0.035
const LEAD_AT = 2.1
const BAR_AT = 2.5
const PARA_AT = 2.7
const CTA_AT = 2.85
const BLUR_IN_DURATION = 0.6
const BLUR_IN_BLUR = 10
const REDUCED_DURATION = 0.4

const REVEALED = ['nav', 'headline', 'lead', 'bar', 'para', 'cta'].map((k) => `[data-intro="${k}"]`).join(',')

const chars = (text: string) =>
  [...text].map((c, i) => (
    <span key={i} className={styles.char}>
      {c}
    </span>
  ))

type Images = { bare: ImageBitmap; moss: ImageBitmap }

export default function Hero() {
  const rootRef = useRef<HTMLElement>(null)
  const numRef = useRef<HTMLSpanElement>(null)
  const introRef = useRef<Intro>({ zoom: ZOOM_FROM, pixel: Math.log2(BLOCK_FROM) })
  const [images, setImages] = useState<Images | null>(null)

  useEffect(() => {
    const root = rootRef.current!
    const num = numRef.current!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const controller = new AbortController()
    let stale = false
    let bitmaps: ImageBitmap[] | null = null

    const counter = { value: 0 }
    const show = () => {
      num.textContent = String(Math.round(counter.value * 100)).padStart(2, '0')
    }

    const ctx = gsap.context(() => {}, root)
    let follow: ((value: number) => void) | null = null
    if (!reduced) {
      ctx.add(() => {
        follow = gsap.quickTo(counter, 'value', { duration: FOLLOW_DURATION, ease: 'power1.out', onUpdate: show })
      })
    }

    const playIntro = () => {
      gsap.killTweensOf(counter) // stop the loading follow; run on from its current value
      const blurIn = (blur: number, duration: number): [gsap.TweenVars, gsap.TweenVars] => [
        { opacity: 0, filter: `blur(${blur}px)` },
        { opacity: 1, filter: 'blur(0px)', duration, ease: 'power2.out', clearProps: 'filter' },
      ]
      const tl = gsap.timeline()
      tl.to(counter, { value: 1, duration: COUNTER_DURATION, ease: 'power1.out', onUpdate: show }, 0)
        .to(introRef.current, { zoom: 1, duration: ZOOM_DURATION, ease: 'expo.out' }, 0)
        .to(introRef.current, { pixel: 0, duration: PIXEL_DURATION, ease: 'none' }, 0)
        .to('[data-intro="counter"]', { opacity: 0, duration: COUNTER_FADE_DURATION, ease: 'power1.in' }, COUNTER_FADE_AT)
        .fromTo('[data-intro="nav"]', ...blurIn(NAV_BLUR, NAV_DURATION), NAV_AT)
        .set('[data-intro="headline"]', { opacity: 1 }, HEADLINE_AT)
      root.querySelectorAll('[data-intro="line"]').forEach((line) => {
        tl.fromTo(
          line.children,
          { opacity: 0, filter: `blur(${CHAR_BLUR}px)`, xPercent: CHAR_SHIFT },
          {
            opacity: 1,
            filter: 'blur(0px)',
            xPercent: 0,
            duration: CHAR_DURATION,
            ease: 'power2.out',
            stagger: CHAR_STAGGER,
            clearProps: 'filter,transform',
          },
          HEADLINE_AT,
        )
      })
      tl.fromTo('[data-intro="lead"]', ...blurIn(BLUR_IN_BLUR, BLUR_IN_DURATION), LEAD_AT)
        .fromTo('[data-intro="bar"]', ...blurIn(BLUR_IN_BLUR, BLUR_IN_DURATION), BAR_AT)
        .fromTo('[data-intro="para"]', ...blurIn(BLUR_IN_BLUR, BLUR_IN_DURATION), PARA_AT)
        .fromTo('[data-intro="cta"]', ...blurIn(BLUR_IN_BLUR, BLUR_IN_DURATION), CTA_AT)
    }

    const playReduced = () => {
      gsap.to(REVEALED, { opacity: 1, duration: REDUCED_DURATION, ease: 'power1.out' })
    }

    const loading = loadImages(IMAGE_URLS, (p) => follow?.(p * PROGRESS_SCALE), controller.signal).catch(
      (err: unknown) => {
        if (!stale) console.error('easylog: log images failed to load', err)
        return null
      },
    )
    const fonts = Promise.all(FONTS.map((f) => document.fonts.load(f))).catch((err: unknown) => {
      console.error('easylog: fonts failed to load', err)
    })

    Promise.all([loading, fonts]).then(([bmp]) => {
      if (stale) {
        bmp?.forEach((b) => b.close())
        return
      }
      bitmaps = bmp
      if (reduced) introRef.current = { zoom: 1, pixel: 0 }
      if (bmp) setImages({ bare: bmp[0], moss: bmp[1] })
      ctx.add(reduced ? playReduced : playIntro)
    })

    return () => {
      stale = true
      controller.abort()
      ctx.revert()
      bitmaps?.forEach((b) => b.close())
    }
  }, [])

  return (
    <main ref={rootRef} className={styles.hero}>
      <LogCanvas bare={images?.bare ?? null} moss={images?.moss ?? null} intro={introRef} />
      <Nav />

      <div className={styles.top}>
        <h1 className={styles.headline} aria-label="Every layer tells a story." data-intro="headline">
          <span className={styles.serif} aria-hidden="true" data-intro="line">
            {chars('Every layer')}
          </span>
          <span className={styles.sans} aria-hidden="true" data-intro="line">
            {chars('tells a story.')}
          </span>
        </h1>
        <p className={`${styles.body} ${styles.lead}`} data-intro="lead">
          Turn forgotten records, scattered logs, and silent activity into something readable.
        </p>
      </div>

      <div className={styles.action}>
        <p className={`${styles.body} ${styles.para}`} data-intro="para">
          EASYLOG transforms historical data into structured decisions — without losing the story behind it.
        </p>
        <a href="#" className={styles.cta} data-intro="cta">
          Start uncovering
        </a>
      </div>

      <div className={styles.bar} data-intro="bar">
        <span className={styles.scroll}>
          <span className={styles.arrow} aria-hidden="true">
            ↓
          </span>
          Scroll down for more
        </span>
        <span>20–26</span>
      </div>

      <p className={styles.counter} data-intro="counter" aria-hidden="true">
        <span ref={numRef}>00</span>
        <span className={styles.pct}>%</span>
      </p>
    </main>
  )
}
