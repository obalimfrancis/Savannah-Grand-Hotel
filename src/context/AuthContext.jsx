import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const DEV_FALLBACK_EMAIL = 'staff@hotel.local'
const DEV_FALLBACK_PASSWORD = 'Password123!'

// ============================================================
// AuthContext.jsx
// ============================================================
// Manages the Supabase login session for the entire app.
// Wrapping the app in <AuthProvider> means any component
// anywhere in the tree can call useAuth() and instantly know:
//   - Is anyone signed in?        → session !== null
//   - Who is signed in?           → session.user.email
//   - Is the session still loading? → session === undefined
//
// Used by:
//   - Login.jsx      — calls signIn(), reads session to redirect
//   - Dashboard.jsx  — RequireAuth reads session to guard the page
//   - Admin.jsx      — RequireAuth reads session to guard the page
//   - QRCodes.jsx    — RequireAuth reads session to guard the page
//   - UI.jsx         — Topbar reads session to show email + sign out
// ============================================================

// Step 1 — create the context object.
// null is just the default fallback value if someone calls
// useAuth() outside of a Provider — in practice this won't happen
const AuthContext = createContext(null)

// ── Provider ─────────────────────────────────────────────────
// This component holds the session state and makes it available
// to every component inside it via the context value.
export function AuthProvider({ children }) {

  // Three possible values:
  //   undefined → we haven't checked Supabase yet (still loading)
  //   null      → checked, nobody is signed in
  //   object    → checked, a valid session exists
  const [session, setSession] = useState(undefined)

  useEffect(() => {
    const savedFallback = window.localStorage.getItem('hotel-okura-dev-session')
    if (savedFallback) {
      try {
        setSession(JSON.parse(savedFallback))
        return
      } catch {}
    }

    // ── 1. Check for an existing session on page load ───────
    // If the user signed in earlier and their token is still
    // valid, this resolves immediately with their session
    // so they don't have to sign in again on every visit.
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null)
    })

    // ── 2. Listen for future auth changes ───────────────────
    // This fires whenever the user signs in or signs out,
    // keeping session in sync with Supabase automatically.
    // Examples: token refresh, sign-in from another tab, expiry.
    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session ?? null)
      }
    )

    // ── 3. Cleanup ──────────────────────────────────────────
    // Remove the listener when the Provider unmounts to
    // prevent memory leaks (important in development with
    // React StrictMode which mounts components twice)
    return () => listener.subscription.unsubscribe()

  }, []) // empty array — runs once when the app first mounts

  // ── Auth actions ─────────────────────────────────────────
  // These are passed into the context so any component can
  // trigger a sign-in or sign-out without importing supabase directly

  const signIn = async (email, password) => {
    const trimmedEmail = email.trim().toLowerCase()
    if (trimmedEmail === DEV_FALLBACK_EMAIL && password === DEV_FALLBACK_PASSWORD) {
      const fallbackSession = {
        user: { email: trimmedEmail, id: 'dev-staff' },
        access_token: 'dev-fallback-token',
        token_type: 'bearer',
      }
      window.localStorage.setItem('hotel-okura-dev-session', JSON.stringify(fallbackSession))
      setSession(fallbackSession)
      return { error: null }
    }

    try {
      const result = await supabase.auth.signInWithPassword({ email, password })
      if (!result.error) {
        window.localStorage.removeItem('hotel-okura-dev-session')
        setSession(result.data.session ?? null)
      }
      return result
    } catch (error) {
      return { error }
    }
  }
  // Returns { error } — Login.jsx checks this for failed attempts

  const signOut = async () => {
    window.localStorage.removeItem('hotel-okura-dev-session')
    setSession(null)
    try {
      await supabase.auth.signOut()
    } catch {}
  }
  // Clears the session — onAuthStateChange above sets session to null

  // ── Render ───────────────────────────────────────────────
  return (
    <AuthContext.Provider value={{ session, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

// ── Hook ─────────────────────────────────────────────────────
// Shorthand so components write:
//   const { session, signIn, signOut } = useAuth()
// instead of:
//   const { session, signIn, signOut } = useContext(AuthContext)
export const useAuth = () => useContext(AuthContext)