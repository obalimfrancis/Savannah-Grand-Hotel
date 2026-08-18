import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { CONFIG } from '../lib/supabase'

export default function Login() {
  const { session, signIn } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const [email, setEmail]     = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw]   = useState(false)
  const [error, setError]     = useState(null)
  const [loading, setLoading] = useState(false)

  const destination = params.get('next') || '/dashboard'

  // If already signed in, skip the login page
  useEffect(() => {
    if (session) navigate(destination, { replace: true })
  }, [session, navigate, destination])

  async function handleSubmit(e) {
    e.preventDefault()
    if (!email || !password) { setError('Please enter your email and password.'); return }
    setLoading(true)
    setError(null)
    const { error } = await signIn(email, password)
    if (error) {
      setError(error.message === 'Invalid login credentials'
        ? 'Incorrect email or password.'
        : error.message)
      setLoading(false)
    } else {
      navigate(destination, { replace: true })
    }
  }

  return (
    <div style={{
      minHeight: '100vh', background: '#1a3a2a',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '1rem',
    }}>
      <div style={{
        background: '#fff', borderRadius: 20,
        padding: '2.5rem 2rem', width: '100%', maxWidth: 380,
      }}>

        {/* Hotel logo + title */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{
            width: 56, height: 56, background: '#1a3a2a',
            borderRadius: 14, display: 'inline-flex',
            alignItems: 'center', justifyContent: 'center',
            fontSize: 26, marginBottom: 12,
          }}>
            🏨
          </div>
          <h1 style={{ fontSize: 17, fontWeight: 700, marginBottom: 4 }}>
            {CONFIG.HOTEL_NAME}
          </h1>
          <p style={{ fontSize: 13, color: '#6b6b6b' }}>
            Sign in to manage orders and menu
          </p>
        </div>

        {/* Error banner */}
        {error && (
          <div style={{
            background: '#fee2e2', color: '#991b1b',
            fontSize: 13, padding: '10px 12px', borderRadius: 8,
            marginBottom: '1rem',
          }}>
            {error}
          </div>
        )}

        <div style={{
          background: '#fef3c7',
          color: '#92400e',
          fontSize: 12,
          padding: '10px 12px',
          borderRadius: 8,
          marginBottom: '1rem',
          lineHeight: 1.5,
        }}>
          Demo staff access: <strong>staff@hotel.local</strong> / <strong>Password123!</strong>
        </div>

        <form onSubmit={handleSubmit}>

          {/* Email field */}
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#6b6b6b', marginBottom: 4 }}>
              Email address
            </label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@hotel.com"
              autoComplete="email"
              style={inputStyle}
            />
          </div>

          {/* Password field with show/hide toggle */}
          <div style={{ marginBottom: '1.25rem' }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#6b6b6b', marginBottom: 4 }}>
              Password
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPw ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                style={{ ...inputStyle, paddingRight: 58 }}
              />
              <button
                type="button"
                onClick={() => setShowPw(p => !p)}
                style={{
                  position: 'absolute', right: 10, top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none', border: 'none',
                  fontSize: 12, color: '#6b6b6b', cursor: 'pointer',
                }}
              >
                {showPw ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          {/* Submit button */}
          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%', padding: 12,
              background: '#1a3a2a', color: '#fff',
              border: 'none', borderRadius: 10,
              fontSize: 15, fontWeight: 600,
              cursor: loading ? 'default' : 'pointer',
              opacity: loading ? 0.6 : 1,
            }}
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>

        </form>

        <p style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: 12, color: '#6b6b6b' }}>
          <a href="/menu" style={{ color: '#1a3a2a', textDecoration: 'none' }}>
            View guest menu
          </a>
          &nbsp;·&nbsp;
          Forgot password? Ask your system admin
        </p>

      </div>
    </div>
  )
}

const inputStyle = {
  width: '100%', padding: '8px 12px',
  border: '1px solid rgba(0,0,0,.15)', borderRadius: 8,
  fontSize: 14, color: '#1c1c1c', outline: 'none',
}