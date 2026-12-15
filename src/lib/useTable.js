import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

export function useTable(token) {
  const [menu, setMenu] = useState(null)
  const [table, setTable] = useState(null)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    const [m, t] = await Promise.all([
      supabase.from('menu_items').select('*').order('id'),
      supabase.rpc('get_table', { p_token: token }),
    ])
    if (m.error || t.error) return setError('Could not load. Check your internet; retrying.')
    if (!t.data) return setError('This QR code is not valid. Ask the staff for help.')

    // When the counter clears the table, forget the saved name once
    const key = `cleared:${token}`
    const before = localStorage.getItem(key)
    localStorage.setItem(key, t.data.cleared_at)
    if (before && before !== t.data.cleared_at) {
      localStorage.removeItem('guest')
      window.location.reload()
      return
    }

    setMenu(m.data)
    setTable(t.data)
    setError('')
  }, [token])

  useEffect(() => {
    refresh()
    const id = setInterval(refresh, 3000)
    return () => clearInterval(id)
  }, [refresh])

  return { menu, table, error, refresh }
}