import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useTable } from '../lib/useTable'
import DishThumb from '../components/DishThumb'

const normalize = v => v.trim().replace(/^./, c => c.toUpperCase())

export default function Cart({ token }) {
  const { menu, table, error, refresh } = useTable(token)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const name = normalize(localStorage.getItem('guest') || '')
  const base = `/t/${token}`

  if (!table) return <main><p role="status">{error || 'Loading cart…'}</p></main>

  const cart = table.items.filter(i => !i.order_id)
  const total = cart.reduce((sum, i) => sum + i.qty * i.price, 0)
  const dish = id => menu.find(m => m.id === id)

  async function run(fn, args) {
    setBusy(true)
    const { error } = await supabase.rpc(fn, { p_token: token, ...args })
    await refresh()
    setBusy(false)
    if (error) { setMsg(`${error.message}. Please try again.`); return false }
    setMsg('')
    return true
  }
  const change = (item, delta) => run('change_cart', { p_guest: name, p_item: item, p_delta: delta })
  async function order() {
    if (await run('place_order', {})) window.location.href = `${base}/bill`
  }

  const inCart = new Set(cart.map(i => i.menu_item_id))
  const cartCats = new Set(cart.map(i => dish(i.menu_item_id)?.category))
  const vegOnly = cart.length > 0 && cart.every(i => dish(i.menu_item_id)?.is_veg)
  const suggestions = [...new Set(menu.map(m => m.category))]
    .filter(c => !cartCats.has(c))
    .map(c => menu.find(m => m.category === c && m.available && !inCart.has(m.id) && (!vegOnly || m.is_veg)))
    .filter(Boolean)
    .slice(0, 3)

  return (
    <main>
      <p><a href={base}>← Back to menu</a></p>
      <h1>Table {table.table_id} cart</h1>
      {!name && <p role="alert">Go back to the menu and enter your name first.</p>}
      {(msg || error) && <p role="alert">{msg || error}</p>}

      <section>
        <h2>Your table’s cart</h2>
        {!cart.length && <p>The cart is empty. Add dishes from the menu.</p>}
        {cart.map(i => (
          <div key={`${i.guest}-${i.menu_item_id}`}>
            <DishThumb item={dish(i.menu_item_id) || { name: i.name }} />
            <p>{i.guest}: {i.name}<small>₹{i.price} each</small></p>
            {i.guest === name ? (
              <>
                <button aria-label={`Remove one ${i.name}`} disabled={busy} onClick={() => change(i.menu_item_id, -1)}>−</button>
                <span>{i.qty}</span>
                <button aria-label={`Add one ${i.name}`} disabled={busy} onClick={() => change(i.menu_item_id, 1)}>+</button>
              </>
            ) : <span>× {i.qty}</span>}
          </div>
        ))}
      </section>

      {!!suggestions.length && name && (
        <section>
          <h2>You might also like</h2>
          {suggestions.map(s => (
            <div key={s.id}>
              <DishThumb item={s} />
              <p>{s.name}<small>₹{s.price}</small></p>
              <button aria-label={`Add ${s.name}`} disabled={busy} onClick={() => change(s.id, 1)}>Add</button>
            </div>
          ))}
        </section>
      )}

      <section>
        <button className="order" disabled={busy || !cart.length} onClick={order}>
          {busy ? 'Please wait…' : `Send order to counter ₹${total}`}
        </button>
        <p><a href={`${base}/bill`}>View my table’s orders and bill</a></p>
      </section>
    </main>
  )
}