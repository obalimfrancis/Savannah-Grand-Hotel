import { useEffect, useState, useCallback } from 'react'
import { fetchPendingCallRequests, subscribeToCallRequests } from '../lib/db'

// ============================================================
// useCallRequests
// ============================================================
// Fetches pending "request a call" tickets on mount, then
// subscribes to Supabase Realtime so the dashboard picks up
// new ones (and clears acknowledged ones) live. Mirrors
// useOrders.js — see that file for the fuller explanation of
// the fetch + realtime pattern. Used by:
//   - Dashboard.jsx — to show the call-requests banner
//
// Returns:
//   calls        — array of pending call requests
//   loading      — true while the initial fetch is in progress
//   error        — holds any fetch error, if the initial load failed
//   refresh      — manually re-fetches pending call requests;
//                  called after marking one handled
//   newCallAlert — holds the payload of the most recently inserted
//                  call request for 6 seconds, then resets to null.
//                  Dashboard.jsx watches this to trigger an alert.
// ============================================================

export function useCallRequests() {
  const [calls,        setCalls]        = useState([])
  const [loading,       setLoading]      = useState(true)
  const [error,         setError]        = useState(null)
  const [newCallAlert,  setNewCallAlert] = useState(null)

  const refresh = useCallback(async () => {
    const data = await fetchPendingCallRequests()
    setCalls(data)
    setError(null)
  }, [])

  useEffect(() => {

    fetchPendingCallRequests()
      .then(data => { setCalls(data); setError(null) })
      .catch(err => {
        console.error(err)
        setError(err)
      })
      .finally(() => setLoading(false))

    const channel = subscribeToCallRequests(async (payload) => {
      try {
        await refresh()
      } catch (err) {
        console.error(err)
        setError(err)
        return
      }

      if (payload.eventType === 'INSERT') {
        setNewCallAlert(payload.new)
        setTimeout(() => setNewCallAlert(null), 6000)
      }
    })

    return () => channel.unsubscribe()

  }, [refresh])

  return { calls, loading, error, refresh, newCallAlert }
}
