import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import DishThumb from '../components/DishThumb'

const ACTION = {
  new: { next: 'preparing', label: 'Accept and start preparing', badge: 'New' },
  preparing: { next: 'served', label: 'Mark served', badge: 'Preparing' },
}

export default function Kitchen() {
  const [session, setSession] = useState(null)
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')
  const [sound, setSound] = useState(false)
  const audio = useRef(null)
  const seen = useRef(null)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const beep = useCallback(() => {
    const ctx = audio.current
    if (!ctx) return
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.2, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5)
    osc.start()
    osc.stop(ctx.currentTime + 0.5)
  }, [])

  function enableSound() {
    audio.current ||= new (window.AudioContext || window.webkitAudioContext)()
    audio.current.resume()
    setSound(true)
    beep()
  }

  const refresh = useCallback(async () => {
    const { data, error } = await supabase.from('orders')
      .select('id, table_id, status, order_items(id, qty, guest, menu_items(name))')
      .in('status', ['new', 'preparing'])
      .eq('paid', false)
      .order('id')
    if (error) return setError(`Could not load orders: ${error.message}. Retrying.`)
    const ids = new Set(data.map(o => o.id))
    if (seen.current && [...ids].some(id => !seen.current.has(id))) beep()
    seen.current = ids
    setOrders(data)
    setError('')
  }, [beep])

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

  async function advance(order) {
    const { error } = await supabase.from('orders')
      .update({ status: ACTION[order.status].next }).eq('id', order.id)
    if (error) return setError('Could not update the order. Try again.')
    refresh()
  }

  if (!session) return (
    <div className="k2-page">
      <main>
        <h1>Kitchen login</h1>
        <form onSubmit={login}>
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required />
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" required />
          <p><button className="k2-action">Log in</button></p>
        </form>
        {error && <p role="alert">{error}</p>}
      </main>
    </div>
  )

  return (
    <div className="k2-page">
      <main>
        <h1>Kitchen orders</h1>
        <p>{orders ? `${orders.length} open` : 'Loading'} · refreshing every 3 seconds</p>
        <p>
          <button className="k2-quiet" onClick={enableSound} disabled={sound}>
            {sound ? 'Sound on' : 'Enable sound'}
          </button>{' '}
          <button className="k2-quiet" onClick={() => supabase.auth.signOut()}>Log out</button>
        </p>
        {error && <p role="alert">{error}</p>}
        {!orders && <p role="status">Loading orders…</p>}
        {orders && !orders.length && <p>No open orders. Approved orders appear here automatically.</p>}

        <div className="k2-grid">
          {orders?.map(o => (
            <section key={o.id} className={`k2-card ${o.status}`}>
              <h2>Table {o.table_id} · order {o.id} · {ACTION[o.status].badge}</h2>
              {o.order_items.map(i => (
                <div key={i.id} className="k2-line">
                  <DishThumb item={{ name: i.menu_items.name }} size={44} />
                  <p>{i.qty} × {i.menu_items.name}<small>for {i.guest}</small></p>
                </div>
              ))}
              <button className="k2-action" onClick={() => advance(o)}>{ACTION[o.status].label}</button>
            </section>
          ))}
        </div>
      </main>
    </div>
  )
}