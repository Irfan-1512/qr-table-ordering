import { useState } from 'react'

const STATUS = { new: 'Sent to kitchen', preparing: 'Preparing', served: 'Served' }

export default function Bill({ items }) {
  const [chosen, setChosen] = useState('')
  const ordered = items.filter(i => i.order_id)

  if (!ordered.length) {
    return (
      <section aria-labelledby="bill-empty-title">
        <h2 id="bill-empty-title">Orders & bill split</h2>
        <p className="empty">No orders sent yet. Placed orders and each person’s share will appear here.</p>
      </section>
    )
  }

  const shares = {}
  for (const i of ordered) shares[i.guest] = (shares[i.guest] || 0) + i.qty * i.price
  const total = Object.values(shares).reduce((a, b) => a + b, 0)

  return (
    <section aria-labelledby="orders-heading">
      <div className="section-head">
        <h2 id="orders-heading" style={{ margin: 0 }}>Sent to kitchen</h2>
        <span className="pill">{ordered.length} {ordered.length === 1 ? 'item' : 'items'}</span>
      </div>

      <ul className="ordered-list">
        {ordered.map((i, n) => (
          <li key={n}>
            <div className="ordered-main">
              <strong>{i.qty} × {i.name}</strong>
              <small>Ordered by {i.guest}</small>
            </div>
            <span className={`status-pill st-${i.status}`}>{STATUS[i.status] || i.status}</span>
          </li>
        ))}
      </ul>

      <div className="split-header">
        <h2 style={{ margin: 0 }}>Split per person</h2>
        <span className="bill-total">Total ₹{total}</span>
      </div>

      <div className="split-list">
        {Object.entries(shares).map(([guest, amount]) => {
          const isSelected = chosen === guest
          return (
            <div key={guest} className={`split-row${isSelected ? ' selected' : ''}`}>
              <div className="split-person">
                <span className="guest-name">{guest}</span>
                <strong className="guest-amt">₹{amount}</strong>
              </div>
              <button
                type="button"
                className={isSelected ? 'btn-split active' : 'btn-split'}
                aria-pressed={isSelected}
                onClick={() => setChosen(guest)}
              >
                {isSelected ? 'Selected' : 'Demo pay'}
              </button>
            </div>
          )
        })}
      </div>

      {chosen && (
        <p role="status" className="demo-notice">
          Demo only: no money was taken from <strong>{chosen}</strong>. Please pay ₹{shares[chosen]} at the counter.
        </p>
      )}
    </section>
  )
}