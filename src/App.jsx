import Menu from './pages/Menu'
import Kitchen from './pages/Kitchen'
import Intro from './components/Intro'
import Counter from './pages/Counter'


export default function App() {
  const path = window.location.pathname
  if (path === '/counter') return <Counter />
  if (path === '/kitchen') return <Kitchen />
  const token = path.match(/^\/t\/([0-9a-f-]{36})$/i)?.[1]
  if (token) {
    return (
      <>
        <Intro />
        <Menu token={token} />
      </>
    )
  }
  return (
    <main className="scan-landing">
      <div className="card">
        <h1>Scan the QR code on your table</h1>
        <p className="hint">
          Point your phone’s camera at the QR code on your table to view the menu, order together, and split the bill.
        </p>
      </div>
    </main>
  )
}