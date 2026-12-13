import Bill from '../components/Bill'
import { useTable } from '../lib/useTable'

export default function BillPage({ token }) {
  const { table, error, refresh } = useTable(token)
  const base = `/t/${token}`
  if (!table) return <main><p role="status">{error || 'Loading orders…'}</p></main>

  const waiting = table.items.filter(i => i.order_id && i.status === 'pending')
  const placed = table.items.filter(i => i.order_id && i.status !== 'pending')

  return (
    <main>
      <p><a href={base}>← Back to menu</a> · <a href={`${base}/cart`}>Cart</a></p>
      <h1>Table {table.table_id} orders</h1>
      {error && <p role="alert">{error}</p>}
      {!waiting.length && !placed.length && <p>No orders yet. Add dishes from the menu.</p>}

      {!!waiting.length && (
        <section>
          <h2>Waiting for the counter to approve</h2>
          <ul>{waiting.map((i, n) => <li key={n}>{i.guest}: {i.qty} × {i.name}</li>)}</ul>
          <p role="status">This page updates by itself once the counter sends it to the kitchen.</p>
        </section>
      )}

      <Bill items={placed} token={token} onChange={refresh} />
    </main>
  )
}