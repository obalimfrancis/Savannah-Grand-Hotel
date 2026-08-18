// ============================================================
// App.jsx — Root of the application
// ============================================================
// This file does three things and nothing else:
//
//   1. Sets up the Router so React Router can manage URLs
//   2. Wraps everything in context providers so global state
//      (session, cart) is available to every page
//   3. Defines every route and maps it to a page component
//
// Every page component is imported here and assigned a URL path.
// Adding a new page = import it here + add a <Route> for it.
// ============================================================

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'

// ── Context providers ────────────────────────────────────────
import { AuthProvider } from './context/AuthContext'
// AuthProvider wraps the whole app so every page can call
// useAuth() to read the session, sign in, or sign out.

import { CartProvider } from './context/CartContext'
// CartProvider wraps the whole app so the cart state persists
// as the guest browses between category tabs on the menu page.
// It only has real effect on Menu.jsx — other pages ignore it.

// ── Page components ──────────────────────────────────────────
import Login     from './pages/login'     // /login     — public
import Menu      from './pages/menu'      // /menu      — public
import Dashboard from './pages/dashboard' // /dashboard — staff only
import Admin     from './pages/admin'     // /admin     — staff only
import QRCodes   from './pages/qrcodes'   // /qrcodes   — staff only

// ============================================================

export default function App() {
  return (

    // ── BrowserRouter ────────────────────────────────────────
    // Enables client-side routing — pages switch without a full
    // browser reload. Must wrap everything that uses routing.
    <BrowserRouter>

      {/* ── AuthProvider ───────────────────────────────────── */}
      {/* Checks Supabase for an existing session on mount,     */}
      {/* then listens for sign-in / sign-out events.           */}
      {/* session is available to all pages via useAuth().      */}
      <AuthProvider>

        {/* ── CartProvider ─────────────────────────────────── */}
        {/* Holds the guest's cart items in a useReducer.       */}
        {/* Placed inside AuthProvider so it can access session */}
        {/* if needed in future, and outside Routes so cart     */}
        {/* state survives navigation between category tabs.    */}
        <CartProvider>

          <Routes>

            {/* ── Public routes ────────────────────────────── */}
            {/* No login required — guests land on these pages  */}

            <Route
              path="/login"
              element={<Login />}
            />
            {/*
              Staff sign-in page. If the user is already signed
              in, Login.jsx redirects them straight to /dashboard
              so they never see the form unnecessarily.
            */}

            <Route
              path="/menu"
              element={<Menu />}
            />
            {/*
              Guest-facing menu. Opened by scanning a QR code.
              The URL includes ?table=Table+12 so the page knows
              which location to tag the order with. No login needed.
            */}

            {/* ── Staff routes ─────────────────────────────── */}
            {/* Each page handles its own auth guard internally  */}
            {/* via the RequireAuth component in UI.jsx.         */}
            {/* If session is null, RequireAuth redirects to     */}
            {/* /login?next=/dashboard (or whichever route).     */}

            <Route
              path="/dashboard"
              element={<Dashboard />}
            />
            {/*
              Live kanban order board for kitchen and room service
              staff. Subscribes to Supabase Realtime so new orders
              appear instantly without refreshing the page.
            */}

            <Route
              path="/admin"
              element={<Admin />}
            />
            {/*
              Menu editor for managers. Add, edit, delete items
              and toggle availability. Changes reflect immediately
              on the guest menu without reprinting anything.
            */}

            <Route
              path="/qrcodes"
              element={<QRCodes />}
            />
            {/*
              Generates a printable sheet of QR codes, one per
              location defined in CONFIG.LOCATIONS. Staff visit
              this page once to print and laminate the codes.
            */}

            {/* ── Fallback routes ───────────────────────────── */}

            <Route
              path="/"
              element={<Navigate to="/dashboard" replace />}
            />
            {/*
              Visiting the bare domain (e.g. savannagrand.com)
              redirects straight to the order dashboard.
              "replace" means the redirect doesn't add an entry
              to the browser history, so pressing Back works cleanly.
            */}

            <Route
              path="*"
              element={<Navigate to="/dashboard" replace />}
            />
            {/*
              Catch-all for any URL that doesn't match a route above
              (e.g. /typo, /old-page). Sends the user to the dashboard
              rather than showing a blank or broken page.
            */}

          </Routes>

        </CartProvider>
      </AuthProvider>
    </BrowserRouter>

  )
}
