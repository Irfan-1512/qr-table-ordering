import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const NEXT = { new: 'preparing', preparing: 'served' }

export default function Kitchen() {
  const [session, setSession] = useState(null)
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const refresh = useCallback(async () => {
    const { data, error } = await supabase.from('orders')
      .select('id, table_id, status, order_items(id, qty, guest, price, menu_items(name))')
      .eq('paid', false).order('id')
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

  if (!session) return (
    <main>
      <h1>Staff login</h1>
      <form onSubmit={login}>
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required />
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" required />
        <p><button>Log in</button></p>
      </form>
      {error && <p role="alert">{error}</p>}
    </main>
  )

  return (
    <main>
      <h1>Kitchen orders</h1>
      <button onClick={() => supabase.auth.signOut()}>Log out</button>
      {error && <p role="alert">{error}</p>}
      {!orders && <p role="status">Loading orders…</p>}
      {orders && !orders.length && <p>No open orders. New ones appear here automatically.</p>}
      {orders?.map(o => (
        <section key={o.id}>
          <h2>Table {o.table_id}, order {o.id} ({o.status})</h2>
          <ul>
            {o.order_items.map(i => (
              <li key={i.id}>{i.qty} × {i.menu_items.name} for {i.guest}</li>
            ))}
          </ul>
          {NEXT[o.status]
            ? <button onClick={() => update(o.id, { status: NEXT[o.status] })}>Mark {NEXT[o.status]}</button>
            : <button onClick={() => update(o.id, { paid: true })}>Mark paid</button>}
        </section>
      ))}
    </main>
  )
}
