import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import Bill from '../components/Bill'

// display only: a stable colour per guest name for the chips
const hue = s => [...(s || '')].reduce((a, c) => a + c.charCodeAt(0) * 31, 0) % 360

const IMG_CACHE_PREFIX = 'mealdb_img_v2:'

async function fetchMealThumb(term) {
  if (!term) return ''
  try {
    const res = await fetch(
      `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(term)}`
    )
    if (!res.ok) return ''
    const data = await res.json()
    return data?.meals?.[0]?.strMealThumb || ''
  } catch {
    return ''
  }
}

async function resolveDishImage(item) {
  if (item?.image_url) return item.image_url
  const rawName = (item?.name || '').trim()
  if (!rawName) return ''

  const key = IMG_CACHE_PREFIX + rawName.toLowerCase()
  try {
    const cached = sessionStorage.getItem(key)
    if (cached !== null) return cached
  } catch {
    // ignore storage restrictions
  }

  const clean = rawName.replace(/\([^)]*\)/g, '').trim()
  let found = await fetchMealThumb(clean)

  if (!found) {
    const words = clean.split(/\s+/).filter(w => w.length > 3)
    for (const word of [...words].reverse()) {
      found = await fetchMealThumb(word)
      if (found) break
    }
  }

  if (!found && item?.category) {
    found = await fetchMealThumb(item.category.trim())
  }

  try {
    sessionStorage.setItem(key, found)
  } catch {
    // ignore quota errors
  }

  return found
}

function DishThumb({ item, src }) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [src])

  const initial = (item.name || '?').trim().charAt(0).toUpperCase()

  if (!src || failed) {
    return (
      <div
        className={`dish-thumb fallback ${item.is_veg ? 'is-veg' : 'is-nonveg'}`}
        aria-hidden="true"
      >
        <span>{initial}</span>
      </div>
    )
  }

  return (
    <img
      className="dish-thumb"
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  )
}

export default function Menu({ token }) {
  const [menu, setMenu] = useState(null)
  const [table, setTable] = useState(null)
  const [guest, setGuest] = useState(() => localStorage.getItem('guest') || '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [images, setImages] = useState({})
  const hadActiveSession = useRef(false)

  const refresh = useCallback(async () => {
    const [m, t] = await Promise.all([
      supabase.from('menu_items').select('*').order('id'),
      supabase.rpc('get_table', { p_token: token }),
    ])
    if (m.error || t.error) return setError('Could not load. Check your internet; retrying.')
    if (!t.data) return setError('This QR code is not valid. Ask the staff for help.')

    if (t.data.items.some(i => i.order_id)) {
      hadActiveSession.current = true
    } else if (hadActiveSession.current && t.data.items.length === 0) {
      hadActiveSession.current = false
      setGuest('')
      localStorage.removeItem('guest')
    }

    setMenu(m.data)
    setTable(t.data)
    setError('')
  }, [token])

  useEffect(() => {
    refresh()
    const id = setInterval(refresh, 3000)
    return () => clearInterval(id)
  }, [refresh])

  useEffect(() => {
    if (!menu?.length) return
    let cancelled = false

    Promise.all(
      menu.map(async item => [item.id, await resolveDishImage(item)])
    ).then(entries => {
      if (cancelled) return
      setImages(prev => {
        const next = { ...prev }
        let changed = false
        for (const [id, url] of entries) {
          if (next[id] !== url) {
            next[id] = url
            changed = true
          }
        }
        return changed ? next : prev
      })
    })

    return () => {
      cancelled = true
    }
  }, [menu])

  async function run(fn, args) {
    setBusy(true)
    const { error } = await supabase.rpc(fn, { p_token: token, ...args })
    await refresh()
    if (error) setError(`${error.message}. Please try again.`)
    setBusy(false)
  }

  function saveName(value) {
    setGuest(value)
    localStorage.setItem('guest', value)
  }

  function jumpToCart(e) {
    const el = document.getElementById('cart')
    if (el) {
      e.preventDefault()
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  if (!table) return (
    <main className="center">
      {error
        ? <p role="alert" className="alert">{error}</p>
        : <>
            <div className="spinner" aria-hidden="true" />
            <p role="status">Loading menu…</p>
          </>}
    </main>
  )

  const cart = table.items.filter(i => !i.order_id)
  const total = cart.reduce((sum, i) => sum + i.qty * i.price, 0)
  const count = cart.reduce((n, i) => n + i.qty, 0)
  const name = guest.trim().replace(/^./, c => c.toUpperCase())
  const mine = id => cart.find(i => i.menu_item_id === id && i.guest === name)?.qty || 0
  const change = (item, delta) => run('change_cart', { p_guest: name, p_item: item, p_delta: delta })
  const categories = [...new Set(menu.map(i => i.category))]
  const special = menu.find(i => i.available) || menu[0]
  const specialImg = special ? images[special.id] : ''

  return (
    <main className="table-page">
      {busy && <div className="topbar" role="status" aria-label="Updating"><span /></div>}

      <header
        className={`hero-seamless${specialImg ? ' has-photo' : ''}`}
        style={
          specialImg
            ? {
                backgroundImage: `linear-gradient(178deg, rgba(127, 29, 29, .78) 0%, rgba(153, 27, 27, .86) 54%, rgba(153, 27, 27, .95) 80%, var(--bg) 100%), url("${specialImg}")`,
              }
            : undefined
        }
      >
        <div className="hero-top">
          <span className="hero-badge">
            <span className="live-dot" aria-hidden="true" />
            Table {table.table_id} · Live
          </span>
          <span className="hero-sub">Shared table bill</span>
        </div>

        {special ? (
          <div className="special-showcase">
            <span className="special-kicker">Chef’s Special Today</span>
            <h1>{special.name}</h1>
            <p className="special-desc">
              {special.category} · Fresh from the kitchen. Order together and split the bill automatically.
            </p>
            <div className="special-actions">
              <span className="special-price">₹{special.price}</span>
              <button
                type="button"
                className="btn-special"
                disabled={busy || !name || !special.available}
                onClick={() => change(special.id, 1)}
              >
                {!name ? 'Enter name below to add' : mine(special.id) ? `In your cart (${mine(special.id)}) · +1` : '+ Add Special'}
              </button>
            </div>
          </div>
        ) : (
          <div className="special-showcase">
            <h1>Table {table.table_id}</h1>
            <p className="special-desc">Order together, split the bill fairly.</p>
          </div>
        )}
      </header>

      <div className="page-flow">
        <div className={`card name-card${name ? ' ready' : ' needs-name'}`}>
          <div className="name-head">
            <label htmlFor="guest" style={{ margin: 0 }}>
              {name ? 'Ordering as' : 'Step 1 · Enter your name'}
            </label>
            {name && (
              <span className="chip" style={{ '--h': hue(name) }}>{name}</span>
            )}
          </div>
          <input
            id="guest"
            value={guest}
            maxLength={20}
            autoComplete="given-name"
            placeholder="e.g. Alex"
            aria-describedby="name-help"
            onChange={e => saveName(e.target.value)}
          />
          <p id="name-help" className={name ? 'hint' : 'hint warn'}>
            {name
              ? 'Your items are tagged under your name in the shared cart and bill.'
              : 'Type your name above to unlock + buttons and Chef’s Special.'}
          </p>
        </div>

        {error && <p role="alert" className="alert">{error}</p>}

        <nav className="cats" aria-label="Menu categories">
          {categories.map(c => <a key={c} href={`#${c}`}>{c}</a>)}
        </nav>

        {categories.map(category => (
          <section key={category} id={category} className="menu-section">
            <div className="cat-head">
              <h2>{category}</h2>
              <span className="cat-count">
                {menu.filter(i => i.category === category).length} dishes
              </span>
            </div>
            {menu.filter(i => i.category === category).map(item => {
              const qty = mine(item.id)
              return (
                <div
                  key={item.id}
                  className={`item${qty ? ' added' : ''}${item.available ? '' : ' soldout'}`}
                >
                  <DishThumb item={item} src={images[item.id]} />
                  <div className="info">
                    <div className="item-title">
                      <span
                        className={item.is_veg ? 'dot veg' : 'dot'}
                        role="img"
                        aria-label={item.is_veg ? 'Veg' : 'Non-veg'}
                      />
                      <span className="nm">{item.name}</span>
                    </div>
                    <div className="item-meta">
                      <span className="price">₹{item.price}</span>
                      {!item.available && <span className="soldout-tag">Sold out</span>}
                    </div>
                  </div>
                  <div className="stepper">
                    <button
                      className="step"
                      aria-label={`Remove one ${item.name}`}
                      disabled={busy || !qty}
                      onClick={() => change(item.id, -1)}
                    >
                      −
                    </button>
                    <span className="qty" aria-live="polite">{qty}</span>
                    <button
                      className="step plus"
                      aria-label={`Add one ${item.name}`}
                      disabled={busy || !name || !item.available}
                      onClick={() => change(item.id, 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
              )
            })}
          </section>
        ))}

        <section id="cart" className="card cart-card">
          <div className="section-head">
            <h2 style={{ margin: 0 }}>Shared table cart</h2>
            {count > 0 && <span className="pill">{count} {count === 1 ? 'item' : 'items'}</span>}
          </div>
          {!cart.length && (
            <p className="empty">
              {name ? 'Cart is empty. Tap + on any dish above to add it.' : 'Enter your name at the top, then tap + to add dishes.'}
            </p>
          )}
          {cart.length > 0 && (
            <ul className="cartlist">
              {cart.map(i => (
                <li key={`${i.guest}-${i.menu_item_id}`}>
                  <span className="chip" style={{ '--h': hue(i.guest) }}>{i.guest}</span>
                  <span className="cart-item-name">{i.qty} × {i.name}</span>
                  <span className="amt">₹{i.qty * i.price}</span>
                </li>
              ))}
            </ul>
          )}
          <button className="order" disabled={busy || !cart.length} onClick={() => run('place_order')}>
            {busy ? 'Sending to kitchen…' : cart.length ? `Place table order · ₹${total}` : 'Add dishes to order'}
          </button>
        </section>

        <div className="card billcard">
          <Bill items={table.items} token={token} onChange={refresh} />
        </div>
      </div>

      {cart.length > 0 && (
        <a className="cartbar" href="#cart" onClick={jumpToCart}>
          <div className="cartbar-left">
            <span className="cartbar-count">{count} {count === 1 ? 'item' : 'items'}</span>
            <span className="cartbar-sub">Shared table cart</span>
          </div>
          <strong className="cartbar-cta">View & order · ₹{total} →</strong>
        </a>
      )}
    </main>
  )
}