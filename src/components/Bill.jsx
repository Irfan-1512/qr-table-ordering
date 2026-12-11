import { useState } from 'react'

const STATUS = { new: 'Sent to kitchen', preparing: 'Preparing', served: 'Served' }

export default function Bill({ items }) {
  const [chosen, setChosen] = useState('')
  const ordered = items.filter(i => i.order_id)
  if (!ordered.length) return null

  const shares = {}
  for (const i of ordered) shares[i.guest] = (shares[i.guest] || 0) + i.qty * i.price
  const total = Object.values(shares).reduce((a, b) => a + b, 0)

  return (
    <section>
      <h2>Your table’s orders</h2>
      <ul>
        {ordered.map((i, n) => (
          <li key={n}>{i.guest}: {i.qty} × {i.name} ({STATUS[i.status]})</li>
        ))}
      </ul>
      <h2>Split bill: ₹{total}</h2>
      {Object.entries(shares).map(([guest, amount]) => (
        <div key={guest}>
          <p>{guest}: ₹{amount}</p>
          <button onClick={() => setChosen(guest)}>Demo pay</button>
        </div>
      ))}
      {chosen && <p role="status">Demo only: no money was taken from {chosen}. Please pay at the counter.</p>}
    </section>
  )
}
