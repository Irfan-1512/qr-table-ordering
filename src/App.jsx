import Menu from './pages/Menu'
import Cart from './pages/Cart'
import BillPage from './pages/BillPage'
import Kitchen from './pages/Kitchen'
import Counter from './pages/Counter'

export default function App() {
  const path = window.location.pathname
  if (path === '/kitchen') return <Kitchen />
  if (path === '/counter') return <Counter />
  const m = path.match(/^\/t\/([0-9a-f-]{36})(\/cart|\/bill)?\/?$/i)
  if (!m) return <main><h1>Scan the QR code on your table</h1></main>
  const [, token, page] = m
  if (page === '/cart') return <Cart token={token} />
  if (page === '/bill') return <BillPage token={token} />
  return <Menu token={token} />
}