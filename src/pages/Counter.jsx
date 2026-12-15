import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import DishThumb from '../components/DishThumb'

export default function Counter() {
  const [session, setSession] = useState(null)
  const [pending, setPending] = useState(null)
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [clearing, setClearing] = useState(null)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const refresh = useCallback(async () => {
    const [o, p] = await Promise.all([
      supabase.from('orders')
        .select('id, table_id, order_items(id, qty, guest, menu_items(name))')
        .eq('status', 'pending').eq('paid', false).order('id'),
      supabase.from('order_items')
        .select('table_id, guest, qty, price, pay_status, orders!inner(paid, status)')
        .eq('orders.paid', false).neq('orders.status', 'pending'),
    ])
    const failed = o.error || p.error
    if (failed) return setError(`Could not load: ${failed.message}. Retrying.`)
    setPending(o.data)
    setRows(p.data)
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

  async function act(fn, args, done = '') {
    const { error } = await supabase.rpc(fn, args)
    if (error) return setError(`Could not complete that: ${error.message}`)
    setError('')
    setNote(done)
    refresh()
  }

  if (!session) return (
    <main>
      <h1>Counter login</h1>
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

  const people = {}
  for (const r of rows || []) {
    const key = `${r.table_id}|${r.guest}`
    people[key] ||= { table: r.table_id, guest: r.guest, amount: 0, claimed: true }
    people[key].amount += r.qty * r.price
    if (r.pay_status !== 'claimed') people[key].claimed = false
  }
  const list = Object.values(people).sort((a, b) => b.claimed - a.claimed || a.table - b.table)

  return (
    <main>
      <h1>Counter</h1>
      <button onClick={() => supabase.auth.signOut()}>Log out</button>
      {error && <p role="alert">{error}</p>}
      {note && <p role="status">{note}</p>}

      <h2>1. Orders to approve</h2>
      {!pending && <p role="status">Loading…</p>}
      {pending && !pending.length && <p>No new orders. They appear here automatically.</p>}
      {pending?.map(o => (
        <section key={o.id}>
          <h3>Table {o.table_id}, order {o.id}</h3>
          {o.order_items.map(i => (
            <div key={i.id}>
              <DishThumb item={{ name: i.menu_items.name }} size={44} />
              <p>{i.qty} × {i.menu_items.name}<small>for {i.guest}</small></p>
            </div>
          ))}
          <button onClick={() => act('approve_order', { p_order: o.id }, `Order ${o.id} sent to the kitchen.`)}>
            Send to kitchen
          </button>{' '}
          <button onClick={() => act('decline_order', { p_order: o.id }, `Order ${o.id} declined. Items are back in the cart.`)}>
            Decline
          </button>
        </section>
      ))}

      <h2>2. Payments</h2>
      {rows && !list.length && <p>Nothing to collect right now.</p>}
      {list.map(p => (
        <section key={`${p.table}-${p.guest}`}>
          <h3>Table {p.table}: {p.guest}, ₹{p.amount}</h3>
          <p>{p.claimed ? 'Customer says they have paid. Check your UPI alert.' : 'Not paid yet.'}</p>
          <button onClick={() => act('confirm_payment', { p_table: p.table, p_guest: p.guest }, `₹${p.amount} from ${p.guest} confirmed.`)}>
            {p.claimed ? `Confirm ₹${p.amount} received` : `Mark ₹${p.amount} paid (cash)`}
          </button>
        </section>
      ))}

      <h2>3. Customers left?</h2>
      <p>Clearing a table closes its cart and open orders. This cannot be undone.</p>
      {[1, 2, 3].map(n => (
        clearing === n ? (
          <span key={n}>
            <button onClick={() => { act('clear_table', { p_table: n }, `Table ${n} cleared.`); setClearing(null) }}>
              Yes, clear table {n}
            </button>{' '}
            <button onClick={() => setClearing(null)}>Cancel</button>{' '}
          </span>
        ) : (
          <button key={n} onClick={() => setClearing(n)}>Clear table {n}</button>
        )
      ))}
    </main>
  )
}