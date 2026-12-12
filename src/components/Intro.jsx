import { useEffect, useState } from 'react'

const NAME = 'Our Restaurant' // change to your restaurant name

export default function Intro() {
  const [phase, setPhase] = useState(() => {
    try {
      if (sessionStorage.getItem('intro')) return 'done'
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 'done'
    } catch {
      /* storage blocked: just play the intro */
    }
    return 'in'
  })

  useEffect(() => {
    if (phase === 'done') return
    try { sessionStorage.setItem('intro', '1') } catch { /* ignore */ }
    const up = setTimeout(() => setPhase('up'), 1100)
    const end = setTimeout(() => setPhase('done'), 1900)
    return () => { clearTimeout(up); clearTimeout(end) }
    // run once on first load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (phase === 'done') return null

  return (
    <div className={`intro ${phase}`} aria-hidden="true">
      <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        <circle cx="32" cy="32" r="13" />
        <circle cx="32" cy="32" r="21" />
        <path d="M6 12v14M10 12v14M14 12v14M10 26v26" />
        <path d="M54 12c-4 4-4 14 0 18v22" />
      </svg>
      <p>{NAME}</p>
    </div>
  )
}