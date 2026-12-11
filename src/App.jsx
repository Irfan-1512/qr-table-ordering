import Menu from './pages/Menu'
import Kitchen from './pages/Kitchen'

export default function App() {
  const path = window.location.pathname
  if (path === '/kitchen') return <Kitchen />
  const token = path.match(/^\/t\/([0-9a-f-]{36})$/i)?.[1]
  return token ? <Menu token={token} /> : <main><h1>Scan the QR code on your table</h1></main>
}
