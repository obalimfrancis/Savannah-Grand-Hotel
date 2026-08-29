import { useEffect, useState, useCallback } from 'react'
import { fetchOrders, subscribeToOrders } from '../lib/db'

// ============================================================
// useOrders
// ============================================================
// Fetches all orders on mount, then subscribes to Supabase
// Realtime so the dashboard updates live without any page
// refresh whenever a guest places an order or a staff member
// advances one through its stages. Used by:
//   - Dashboard.jsx — to render the kanban board
//
// Returns:
//   orders         — array of all orders with their line items
//   loading        — true while the initial fetch is in progress
//   refresh        — manually re-fetches all orders; called after
//                    advancing an order status so the UI stays in
//                    sync even if the realtime event is slightly delayed
//   newOrderAlert  — holds the payload of the most recently inserted
//                    order for 4 seconds, then resets to null.
//                    Dashboard.jsx watches this to trigger a toast
//                    notification and an audio beep.
// ============================================================

export function useOrders() {
  const [orders,        setOrders]        = useState([])
  const [loading,       setLoading]       = useState(true)
  const [error,         setError]         = useState(null)
  const [newOrderAlert, setNewOrderAlert] = useState(null)

  // useCallback so the function reference stays stable across
  // re-renders — prevents the useEffect below from re-running
  const refresh = useCallback(async () => {
    const data = await fetchOrders()
    setOrders(data)
    setError(null)
  }, [])

  useEffect(() => {

    // ── 1. Initial data load ────────────────────────────────
    fetchOrders()
      .then(data => { setOrders(data); setError(null) })
      .catch(err => {
        console.error(err)
        setError(err)
      })
      .finally(() => setLoading(false))

    // ── 2. Realtime subscription ────────────────────────────
    // Supabase pushes a payload whenever any row in the orders
    // table is inserted, updated, or deleted.
    // We re-fetch the full list each time so line items (which
    // live in a separate table) are always included.
    const channel = subscribeToOrders(async (payload) => {
      try {
        await refresh()
      } catch (err) {
        console.error(err)
        setError(err)
        return
      }

      // If it's a brand-new order, set the alert so Dashboard
      // can show a notification and play a sound
      if (payload.eventType === 'INSERT') {
        setNewOrderAlert(payload.new)
        // Auto-clear after 4 seconds so the alert only fires once
        setTimeout(() => setNewOrderAlert(null), 4000)
      }
    })

    // ── 3. Cleanup ──────────────────────────────────────────
    // Unsubscribe when the Dashboard component unmounts to
    // avoid memory leaks and duplicate events
    return () => channel.unsubscribe()

  }, [refresh]) // refresh is stable so this only runs on mount

  return { orders, loading, error, refresh, newOrderAlert }
}