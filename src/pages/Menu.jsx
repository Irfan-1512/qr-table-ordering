import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import Bill from '../components/Bill'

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

  if (!table) return <main><p role="status">{error || 'Loading menu…'}</p></main>

  const cart = table.items.filter(i => !i.order_id)
  const total = cart.reduce((sum, i) => sum + i.qty * i.price, 0)
  const name = guest.trim().replace(/^./, c => c.toUpperCase())
  const mine = id => cart.find(i => i.menu_item_id === id && i.guest === name)?.qty || 0
  const change = (item, delta) => run('change_cart', { p_guest: name, p_item: item, p_delta: delta })

  return (
    <main>
      <h1>Table {table.table_id} menu</h1>
      <label htmlFor="guest">Your name</label>
      <input id="guest" value={guest} maxLength={20} onChange={e => saveName(e.target.value)} />
      {!name && <p>Enter your name to start adding items.</p>}
      {error && <p role="alert">{error}</p>}

      {[...new Set(menu.map(i => i.category))].map(category => (
        <section key={category}>
          <h2>{category}</h2>
          {menu.filter(i => i.category === category).map(item => (
            <div key={item.id}>
              <p>{item.name} ({item.is_veg ? 'Veg' : 'Non-veg'}) ₹{item.price}
                {!item.available && ' (sold out)'}</p>
              <button aria-label={`Remove one ${item.name}`} disabled={busy || !mine(item.id)}
                onClick={() => change(item.id, -1)}>−</button>
              <span>{mine(item.id)}</span>
              <button aria-label={`Add one ${item.name}`} disabled={busy || !name || !item.available}
                onClick={() => change(item.id, 1)}>+</button>
            </div>
          ))}
        </section>
      ))}

      <Bill items={table.items} />

      <section>
        <h2>Table cart</h2>
        {!cart.length && <p>Cart is empty. Tap + on a dish to add it.</p>}
        <ul>
          {cart.map(i => (
            <li key={`${i.guest}-${i.menu_item_id}`}>{i.guest}: {i.qty} × {i.name} = ₹{i.qty * i.price}</li>
          ))}
        </ul>
        <button className="order" disabled={busy || !cart.length} onClick={() => run('place_order')}>
          {busy ? 'Please wait…' : `Place table order ₹${total}`}
        </button>
      </section>
    </main>
  )
}
