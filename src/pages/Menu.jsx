import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import Bill from '../components/Bill'

// display only: a stable colour per guest name for the chips
const hue = s => [...(s || '')].reduce((a, c) => a + c.charCodeAt(0) * 31, 0) % 360

export default function Menu({ token }) {
  const [menu, setMenu] = useState(null)
  const [table, setTable] = useState(null)
  const [guest, setGuest] = useState(() => localStorage.getItem('guest') || '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(async () => {
    const [m, t] = await Promise.all([
      supabase.from('menu_items').select('*').order('id'),
      supabase.rpc('get_table', { p_token: token }),
    ])
    if (m.error || t.error) return setError('Could not load. Check your internet; retrying.')
    if (!t.data) return setError('This QR code is not valid. Ask the staff for help.')
    setMenu(m.data)
    setTable(t.data)
    setError('')
  }, [token])

  useEffect(() => {
    refresh()
    const id = setInterval(refresh, 3000)
    return () => clearInterval(id)
  }, [refresh])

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

  return (
    <main>
      {busy && <div className="topbar" role="status" aria-label="Updating"><span /></div>}

      <header className="hero">
        <h1>Table {table.table_id}</h1>
        <p>Order together, split the bill fairly.</p>
      </header>

      <div className="card">
        <label htmlFor="guest" style={{ marginTop: 0 }}>Your name</label>
        <input id="guest" value={guest} maxLength={20} autoComplete="given-name"
          aria-describedby="name-help" onChange={e => saveName(e.target.value)} />
        <p id="name-help" className={name ? 'hint' : 'hint warn'}>
          {name
            ? 'Your items appear under this name in the shared cart and the bill.'
            : 'Enter your name to start adding items.'}
        </p>
      </div>

      {error && <p role="alert" className="alert">{error}</p>}

      <nav className="cats" aria-label="Menu categories">
        {categories.map(c => <a key={c} href={`#${c}`}>{c}</a>)}
      </nav>

      {categories.map(category => (
        <section key={category} id={category} className="menu-section">
          <h2>{category}</h2>
          {menu.filter(i => i.category === category).map(item => (
            <div key={item.id}
              className={`item${mine(item.id) ? ' added' : ''}${item.available ? '' : ' soldout'}`}>
              <p className="info">
                <span className={item.is_veg ? 'dot veg' : 'dot'} role="img"
                  aria-label={item.is_veg ? 'Veg' : 'Non-veg'} />
                <span className="nm">{item.name}</span>
                <small>₹{item.price}{!item.available && ' (sold out)'}</small>
              </p>
              <div className="stepper">
                <button className="step" aria-label={`Remove one ${item.name}`}
                  disabled={busy || !mine(item.id)} onClick={() => change(item.id, -1)}>−</button>
                <span className="qty">{mine(item.id)}</span>
                <button className="step" aria-label={`Add one ${item.name}`}
                  disabled={busy || !name || !item.available} onClick={() => change(item.id, 1)}>+</button>
              </div>
            </div>
          ))}
        </section>
      ))}

      <div className="card billcard">
        <Bill items={table.items} />
      </div>

      <section id="cart" className="card">
        <h2 style={{ marginTop: 0 }}>Table cart</h2>
        {!cart.length && <p className="empty">Cart is empty. Tap + on a dish to add it.</p>}
        <ul className="cartlist">
          {cart.map(i => (
            <li key={`${i.guest}-${i.menu_item_id}`}>
              <span className="chip" style={{ '--h': hue(i.guest) }}>{i.guest}</span>
              <span>{i.qty} × {i.name}</span>
              <span className="amt">₹{i.qty * i.price}</span>
            </li>
          ))}
        </ul>
        <button className="order" disabled={busy || !cart.length} onClick={() => run('place_order')}>
          {busy ? 'Please wait…' : `Place table order ₹${total}`}
        </button>
      </section>

      {cart.length > 0 && (
        <a className="cartbar" href="#cart">
          <span>{count} {count === 1 ? 'item' : 'items'}</span>
          <strong>View table cart: ₹{total}</strong>
        </a>
      )}
    </main>
  )
}