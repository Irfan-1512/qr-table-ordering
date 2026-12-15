import { useState } from 'react'
import { supabase } from '../lib/supabase'

const UPI_ID = import.meta.env.VITE_UPI_ID
const SHOP = import.meta.env.VITE_RESTAURANT_NAME || 'Restaurant'
const STATUS = { new: 'Sent to kitchen', preparing: 'Preparing', served: 'Served' }

export default function Bill({ items, token, onChange }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const ordered = items.filter(i => i.order_id)
  if (!ordered.length) return null

  // Per person: how much is unpaid, waiting for the counter, or paid
  const people = {}
  for (const i of ordered) {
    const p = (people[i.guest] ||= { unpaid: 0, claimed: 0, paid: 0 })
    p[i.pay_status] += i.qty * i.price
  }
  const total = ordered.reduce((sum, i) => sum + i.qty * i.price, 0)

  async function claim(guest) {
    setBusy(guest)
    const { error } = await supabase.rpc('claim_payment', { p_token: token, p_guest: guest })
    setError(error ? 'Could not send. Please try again.' : '')
    await onChange?.()
    setBusy('')
  }

  const upiLink = amount =>
    `upi://pay?pa=${encodeURIComponent(UPI_ID)}&pn=${encodeURIComponent(SHOP)}` +
    `&am=${amount}.00&cu=INR&tn=${encodeURIComponent('Table bill')}`

  return (
    <section>
      <h2>Your table’s orders</h2>
      <ul>
        {ordered.map((i, n) => (
          <li key={n}>{i.guest}: {i.qty} × {i.name} ({STATUS[i.status] || i.status})</li>
        ))}
      </ul>

      <h2>Split bill: ₹{total}</h2>
      {error && <p role="alert">{error}</p>}

      {Object.entries(people).map(([guest, p]) => (
        <div key={guest}>
          <p>{guest}: ₹{p.unpaid + p.claimed + p.paid}</p>

          {p.unpaid > 0 && (
            <>
              {UPI_ID
                ? <a href={upiLink(p.unpaid)}>Pay ₹{p.unpaid} with UPI</a>
                : <small>Pay ₹{p.unpaid} at the counter.</small>}
              <button disabled={busy === guest} onClick={() => claim(guest)}>
                {busy === guest ? 'Sending…' : 'I’ve paid'}
              </button>
              <small>Paying cash? Pay at the counter and the cashier will mark it paid.</small>
            </>
          )}

          {p.unpaid === 0 && p.claimed > 0 && (
            <small>Payment sent. Waiting for the counter to confirm.</small>
          )}
          {p.unpaid === 0 && p.claimed === 0 && <small>Paid. Thank you!</small>}
        </div>
      ))}
    </section>
  )
}