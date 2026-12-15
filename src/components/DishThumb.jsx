import { useEffect, useState } from 'react'

const KEY = 'dish_img_v3:'
const inflight = new Map()

async function search(term) {
  const res = await fetch(
    `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(term)}`)
  const data = await res.json()
  return data.meals?.[0]?.strMealThumb || ''
}

// Try the full dish name first, then each word (longest useful words last-to-first)
async function lookup(name) {
  const cached = sessionStorage.getItem(KEY + name)
  if (cached !== null) return cached
  if (!inflight.has(name)) {
    const words = name.split(/\s+/).filter(w => w.length >= 4).reverse()
    inflight.set(name, (async () => {
      try {
        for (const term of [name, ...words]) {
          const url = await search(term)
          if (url) { sessionStorage.setItem(KEY + name, url); return url }
        }
        sessionStorage.setItem(KEY + name, '')
      } catch { /* offline: show the letter instead */ }
      return ''
    })().finally(() => inflight.delete(name)))
  }
  return inflight.get(name)
}

export default function DishThumb({ item, size = 56 }) {
  const [url, setUrl] = useState(item.image_url || '')

  useEffect(() => {
    if (item.image_url) return
    let alive = true
    lookup(item.name).then(u => { if (alive) setUrl(u) })
    return () => { alive = false }
  }, [item.name, item.image_url])

  const box = { width: size, height: size, flex: 'none', borderRadius: '0.5rem' }
  return url ? (
    <img src={url} alt="" loading="lazy" style={{ ...box, objectFit: 'cover' }} />
  ) : (
    <span aria-hidden="true" style={{ ...box, display: 'grid', placeItems: 'center',
      background: '#e7d9c8', color: '#180E0A', fontWeight: 700 }}>
      {item.name.charAt(0)}
    </span>
  )
}