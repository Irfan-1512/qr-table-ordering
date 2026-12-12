import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export default function Counter() {
  const [session, setSession] = useState(null)
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const refresh = useCallback(async () => {
    const { data, error } = await supabase.from('order_items')
      .select('table_id, guest, qty, price, pay_status, orders!inner(paid)')
      .eq('orders.paid', false)
    if (error) return setError('Could not load payments. Check your internet; retrying.')
    setRows(data)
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

  async function confirm(table, guest) {
    const { error } = await supabase.rpc('confirm_payment', { p_table: table, p_guest: guest })
    if (error) return setError('Could not confirm the payment. Try again.')
    refresh()
  }

  if (!session) return (
    <main>
      <h1>Payment counter login</h1>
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
      <h1>Payment counter</h1>
      <button onClick={() => supabase.auth.signOut()}>Log out</button>
      {error && <p role="alert">{error}</p>}
      {!rows && <p role="status">Loading payments…</p>}
      {rows && !list.length && <p>Nothing to collect. New bills appear here automatically.</p>}
      {list.map(p => (
        <section key={`${p.table}-${p.guest}`}>
          <h2>Table {p.table}: {p.guest}, ₹{p.amount}</h2>
          <p>{p.claimed ? 'Customer says they have paid. Check your UPI alert.' : 'Not paid yet.'}</p>
          <button onClick={() => confirm(p.table, p.guest)}>
            {p.claimed ? `Confirm ₹${p.amount} received` : `Mark ₹${p.amount} paid (cash)`}
          </button>
        </section>
      ))}
    </main>
  )
}