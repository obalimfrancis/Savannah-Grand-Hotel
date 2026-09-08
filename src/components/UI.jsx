import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { THEME } from '../lib/theme'

export function Topbar({ title, subtitle, links = [] }) {
  const { session, signOut } = useAuth()
  const navigate = useNavigate()

  async function handleSignOut() {
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <header style={{
      background: THEME.navy,
      color: '#fff',
      padding: '16px 1rem',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 12,
      flexWrap: 'wrap',
    }}>
      <div>
        <h1 style={{ fontSize: 17, fontWeight: 700, margin: 0 }}>{title}</h1>
        {subtitle && (
          <div style={{ fontSize: 12, opacity: 0.8, marginTop: 2 }}>
            {subtitle}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        {links.map(link => (
          <a
            key={link.href}
            href={link.href}
            style={{ color: '#fff', textDecoration: 'none', fontSize: 13 }}
          >
            {link.label}
          </a>
        ))}
        {session?.user?.email && (
          <button
            onClick={handleSignOut}
            style={{
              background: 'transparent',
              border: '1px solid rgba(255,255,255,0.35)',
              color: '#fff',
              borderRadius: 8,
              padding: '6px 10px',
              cursor: 'pointer',
              fontSize: 12,
            }}
          >
            Sign out
          </button>
        )}
      </div>
    </header>
  )
}

// Pass roles={['manager']} to restrict a page to specific roles.
// Omit it (as Dashboard.jsx does) to allow any signed-in staff member.
export function RequireAuth({ children, roles }) {
  const { session, role } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    if (session === null) {
      const next = encodeURIComponent(location.pathname)
      navigate(`/login?next=${next}`, { replace: true })
    }
  }, [session, location.pathname, navigate])

  if (session === undefined) return <Spinner />
  if (!session) return null

  if (roles && !roles.includes(role)) {
    return (
      <div style={{
        minHeight: '60vh', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', gap: 8,
        padding: '2rem', textAlign: 'center',
      }}>
        <div style={{ fontSize: 15, fontWeight: 700 }}>You don't have access to this page</div>
        <p style={{ fontSize: 13, color: '#6b6b6b', maxWidth: 320 }}>
          This area is restricted to managers. Ask a manager if you need access.
        </p>
        <a href="/dashboard" style={{ fontSize: 13, color: THEME.navy, fontWeight: 600 }}>
          ← Back to dashboard
        </a>
      </div>
    )
  }

  return children
}

export function Spinner() {
  return (
    <div style={{
      minHeight: '40vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: '#6b6b6b',
      fontSize: 14,
    }}>
      Loading…
    </div>
  )
}

export function Toggle({ checked, onChange, label }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
      <input
        type="checkbox"
        checked={checked}
        onChange={e => onChange(e.target.checked)}
      />
      <span>{label}</span>
    </label>
  )
}

export function StatCard({ label, value, sub, color = THEME.navy }) {
  return (
    <div style={{
      background: '#fff',
      border: '1px solid rgba(0,0,0,0.08)',
      borderRadius: 12,
      padding: '12px 14px',
      boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
    }}>
      <div style={{ fontSize: 11, textTransform: 'uppercase', color: '#6b6b6b', letterSpacing: '.5px' }}>
        {label}
      </div>
      <div style={{ fontSize: 20, fontWeight: 700, color, marginTop: 4 }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: '#6b6b6b', marginTop: 2 }}>{sub}</div>}
    </div>
  )
}

export function Toast({ message, urgent = false, onDone }) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, urgent ? 6000 : 1800)
    return () => window.clearTimeout(timer)
  }, [onDone, urgent])

  return (
    <div style={{
      position: 'fixed',
      bottom: 18,
      left: '50%',
      transform: 'translateX(-50%)',
      background: urgent ? '#dc2626' : THEME.navy,
      color: '#fff',
      padding: urgent ? '14px 20px' : '10px 14px',
      borderRadius: urgent ? 14 : 999,
      fontSize: urgent ? 15 : 13,
      fontWeight: urgent ? 700 : 400,
      zIndex: 100,
      boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
    }}>
      {message}
    </div>
  )
}

export function Badge({ status = 'done' }) {
  const label = {
    done: 'Completed',
    new: 'New',
    preparing: 'Preparing',
    ready: 'Ready',
  }[status] || status

  const color = {
    done: '#6b7280',
    new: '#ef4444',
    preparing: '#f59e0b',
    ready: '#10b981',
  }[status] || '#6b7280'

  return (
    <span style={{
      display: 'inline-block',
      padding: '4px 8px',
      borderRadius: 999,
      background: `${color}15`,
      color,
      fontSize: 11,
      fontWeight: 700,
    }}>
      {label}
    </span>
  )
}

export function ItemTags({ item }) {
  const tags = []
  if (item?.is_vegetarian) tags.push('Vegetarian')
  if (item?.is_popular) tags.push('Popular')
  if (item?.is_chefs_pick) tags.push("Chef's pick")

  if (!tags.length) return null

  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
      {tags.map(tag => (
        <span key={tag} style={{
          fontSize: 11,
          color: THEME.navy,
          background: '#eef1f7',
          padding: '3px 7px',
          borderRadius: 999,
        }}>
          {tag}
        </span>
      ))}
    </div>
  )
}
