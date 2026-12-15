import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

// Format in .env.local: 1:token,2:token,3:token
const tables = (import.meta.env.VITE_DEMO_TABLES || '')
  .split(',')
  .map(pair => pair.trim().split(':'))
  .map(([n, token]) => ({ n, token }))
  .filter(t => t.n && /^[0-9a-f-]{36}$/i.test(t.token || ''))

function TableCard({ n, token }) {
  const [qr, setQr] = useState('')
  const link = `${window.location.origin}/t/${token}`

  useEffect(() => {
    QRCode.toDataURL(link, {
      width: 480,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#180E0A', light: '#FFF7ED' },
    }).then(setQr).catch(() => setQr(''))
  }, [link])

  return (
    <section className="home-card">
      <h2>Table {n}</h2>
      {qr
        ? <img src={qr} alt={`QR code to order at table ${n}`} width="200" height="200" />
        : <p role="status">Making QR code…</p>}
      <a className="home-btn" href={`/t/${token}`}>Open table {n}</a>
    </section>
  )
}

export default function Home() {
  const onLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname)

  return (
    <main className="home">
      <nav className="home-staff" aria-label="Staff pages">
        <a className="home-btn" href="/kitchen">Kitchen</a>
        <a className="home-btn" href="/counter">Counter</a>
      </nav>

      <h1>QR Table Ordering &amp; Split Bill</h1>
      <p>Scan a table QR code with your phone to see the menu, share one cart and split the bill.</p>

      {tables.length > 0 && onLocalhost && (
        <p role="alert">
          You opened this page as localhost, so phones cannot open these QR codes.
          Open it with your network address instead, for example http://192.168.1.10:5173
        </p>
      )}

      {tables.length > 0
        ? <div className="home-grid">{tables.map(t => <TableCard key={t.n} {...t} />)}</div>
        : <p>Scan the QR code on your table to start ordering.</p>}
    </main>
  )
}