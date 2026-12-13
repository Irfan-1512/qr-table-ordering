import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'

const NEXT = { new: 'preparing', preparing: 'served' }
const COLUMNS = [
  ['new', 'New orders'],
  ['preparing', 'Preparing'],
  ['served', 'Served · waiting for payment'],
]
const KNOWN = COLUMNS.map(([s]) => s)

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

async function resolveDishImage(rawName) {
  const name = (rawName || '').trim()
  if (!name) return ''

  const key = IMG_CACHE_PREFIX + name.toLowerCase()
  try {
    const cached = sessionStorage.getItem(key)
    if (cached !== null) return cached
  } catch {
    // ignore storage restrictions
  }

  const clean = name.replace(/\([^)]*\)/g, '').trim()
  let found = await fetchMealThumb(clean)

  if (!found) {
    const words = clean.split(/\s+/).filter(w => w.length > 3)
    for (const word of [...words].reverse()) {
      found = await fetchMealThumb(word)
      if (found) break
    }
  }

  try {
    sessionStorage.setItem(key, found)
  } catch {
    // ignore quota errors
  }

  return found
}

// two soft tones, made with Web Audio (no sound files)
function ping(ctx) {
  const t = ctx.currentTime
  ;[660, 880].forEach((f, i) => {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    const at = t + i * 0.18
    o.frequency.value = f
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(0.2, at + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.3)
    o.connect(g)
    g.connect(ctx.destination)
    o.start(at)
    o.stop(at + 0.32)
  })
}

function KitchenDishThumb({ name, src }) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [src])

  const initial = (name || '?').trim().charAt(0).toUpperCase()

  if (!src || failed) {
    return (
      <span className="k-dish-thumb fallback" aria-hidden="true">
        {initial}
      </span>
    )
  }

  return (
    <img
      className="k-dish-thumb"
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  )
}

function OrderCard({ o, images, update }) {
  const next = NEXT[o.status]
  const orderTotal = o.order_items.reduce((sum, i) => sum + i.qty * (i.price || 0), 0)

  return (
    <article className={`order-card s-${o.status}`}>
      <div className="ohead">
        <h3>Table {o.table_id}</h3>
        <span className="badge">{o.status}</span>
      </div>
      <p className="meta">
        Order #{o.id} {orderTotal > 0 ? `· ₹${orderTotal}` : ''}
      </p>
      <ul>
        {o.order_items.map(i => {
          const dishName = i.menu_items?.name || 'Item'
          return (
            <li key={i.id}>
              <span className="item-line">
                <KitchenDishThumb name={dishName} src={images[dishName]} />
                <span><b>{i.qty} ×</b> {dishName}</span>
              </span>
              <span className="for">for {i.guest}</span>
            </li>
          )
        })}
      </ul>
      {next
        ? <button className="btn primary big" onClick={() => update(o.id, { status: next })}>Mark {next}</button>
        : <button className="btn paid big" onClick={() => update(o.id, { paid: true })}>Mark paid</button>}
    </article>
  )
}

export default function Kitchen() {
  const [session, setSession] = useState(null)
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')
  const [sound, setSound] = useState(false)
  const [images, setImages] = useState({})
  const audio = useRef(null)
  const seen = useRef(null)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const refresh = useCallback(async () => {
    const { data, error } = await supabase.from('orders')
      .select('id, table_id, status, order_items(id, qty, guest, price, menu_items(name))')
      .eq('paid', false).neq('status', 'pending').order('id')
    if (error) return setError('Could not load orders. Check your internet; retrying.')
    setOrders(data)
    setError('')
  }, [])

  useEffect(() => {
    if (!session) return
    refresh()
    const id = setInterval(refresh, 3000)
    return () => clearInterval(id)
  }, [session, refresh])

  useEffect(() => {
    if (!orders?.length) return
    let cancelled = false
    const names = [
      ...new Set(
        orders.flatMap(o => o.order_items.map(i => i.menu_items?.name).filter(Boolean))
      ),
    ]

    Promise.all(
      names.map(async name => [name, await resolveDishImage(name)])
    ).then(entries => {
      if (cancelled) return
      setImages(prev => {
        const next = { ...prev }
        let changed = false
        for (const [name, url] of entries) {
          if (next[name] !== url) {
            next[name] = url
            changed = true
          }
        }
        return changed ? next : prev
      })
    })

    return () => {
      cancelled = true
    }
  }, [orders])

  // ping when an order appears that we have not seen before (never on first load)
  useEffect(() => {
    if (!orders) return
    if (seen.current && sound && audio.current && orders.some(o => !seen.current.has(o.id))) {
      audio.current.resume?.()
      ping(audio.current)
    }
    seen.current = new Set(orders.map(o => o.id))
  }, [orders, sound])

  // browsers only allow sound after a tap, so staff tap this once per page load
  function toggleSound() {
    if (sound) return setSound(false)
    try {
      audio.current = audio.current || new (window.AudioContext || window.webkitAudioContext)()
      audio.current.resume()
      ping(audio.current)
      setSound(true)
    } catch {
      setError('This browser cannot play sounds.')
    }
  }

  async function login(e) {
    e.preventDefault()
    const f = new FormData(e.target)
    const { error } = await supabase.auth.signInWithPassword({
      email: f.get('email'), password: f.get('password'),
    })
    setError(error ? 'Login failed. Check your email and password.' : '')
  }

  async function update(id, changes) {
    const { error } = await supabase.from('orders').update(changes).eq('id', id)
    if (error) return setError('Could not update the order. Try again.')
    refresh()
  }

  async function clearTable(n) {
    if (!window.confirm(`Clear table ${n}? Its cart and open orders will be closed.`)) return
    const { error } = await supabase.rpc('clear_table', { p_table: n })
    if (error) return setError('Could not clear the table. Try again.')
    refresh()
  }

  if (!session) return (
    <main className="kitchen login">
      <form className="card" onSubmit={login}>
        <h1>Staff login</h1>
        <p className="hint">Only restaurant staff can view kitchen orders.</p>
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required />
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required />
        <p style={{ marginTop: '1.25rem' }}>
          <button className="btn primary big" style={{ width: '100%' }}>Log in</button>
        </p>
        {error && <p role="alert" className="alert">{error}</p>}
      </form>
    </main>
  )

  const rest = orders ? orders.filter(o => !KNOWN.includes(o.status)) : []

  return (
    <main className="kitchen">
      <div className="ktop">
        <div>
          <h1>Kitchen orders</h1>
          {orders && <p className="hint" role="status">{orders.length} open · refreshing every 3 seconds</p>}
          {!sound && <p className="hint">Tap Enable sound once to hear an alert for new orders.</p>}
        </div>
        <div className="kbtns">
          <button className={`btn ghost${sound ? ' on' : ''}`} aria-pressed={sound} onClick={toggleSound}>
            {sound ? 'Sound on' : 'Enable sound'}
          </button>
          <button className="btn ghost" onClick={() => supabase.auth.signOut()}>Log out</button>
        </div>
      </div>

      {error && <p role="alert" className="alert">{error}</p>}
      {!orders && !error && (
        <div className="loading"><div className="spinner" aria-hidden="true" /><p role="status">Loading orders…</p></div>
      )}
      {orders && !orders.length && (
        <p className="empty">No open orders. New ones appear here automatically.</p>
      )}

      {orders && COLUMNS.map(([s, label]) => {
        const list = orders.filter(o => o.status === s)
        return list.length > 0 && (
          <section key={s} className="k-section" aria-labelledby={`col-${s}`}>
            <h2 id={`col-${s}`}>{label}<span className="count">{list.length}</span></h2>
            <div className="board">
              {list.map(o => <OrderCard key={o.id} o={o} images={images} update={update} />)}
            </div>
          </section>
        )
      })}

      {rest.length > 0 && (
        <section className="k-section" aria-labelledby="col-other">
          <h2 id="col-other">Other<span className="count">{rest.length}</span></h2>
          <div className="board">
            {rest.map(o => <OrderCard key={o.id} o={o} images={images} update={update} />)}
          </div>
        </section>
      )}

      <section className="card danger-zone" aria-labelledby="clear-title">
        <h2 id="clear-title" style={{ marginTop: 0 }}>Customers left?</h2>
        <p className="hint">Clearing a table closes its cart and open orders. This cannot be undone.</p>
        <div className="row" style={{ marginTop: '1rem' }}>
          {[1, 2, 3].map(n => (
            <button key={n} className="btn danger" onClick={() => clearTable(n)}>Clear table {n}</button>
          ))}
        </div>
      </section>
    </main>
  )
}