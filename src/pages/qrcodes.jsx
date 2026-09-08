import { useEffect, useRef, useState } from 'react'
import { CONFIG } from '../lib/supabase'
import { THEME } from '../lib/theme'
import { Topbar, RequireAuth } from '../components/UI'

// Location groups — each section gets its own heading on the print sheet
const SECTIONS = [
  { label: 'Restaurant tables', filter: l => l.startsWith('Table') },
  { label: 'Venue areas',       filter: l => l === 'Pool Bar' || l === 'Lobby Lounge' },
  { label: 'Rooms — floor 1',   filter: l => l.startsWith('Room 1') },
  { label: 'Rooms — floor 2',   filter: l => l.startsWith('Room 2') },
  { label: 'Rooms — floor 3',   filter: l => l.startsWith('Room 3') },
]

// ── Single QR code card ──────────────────────────────────────
// Renders a canvas and generates the QR code into it once the
// QRCode library is loaded on the page.
function QRCard({ location, siteUrl }) {
  const canvasRef = useRef(null)
  const url = `${siteUrl.replace(/\/$/, '')}/menu?table=${encodeURIComponent(location)}`

  useEffect(() => {
    if (!canvasRef.current || !window.QRCode) return
    window.QRCode.toCanvas(canvasRef.current, url, {
      width: 150,
      margin: 1,
      color: { dark: THEME.navy, light: '#ffffff' },
    }).catch(console.error)
  }, [url])

  return (
    <div style={{
      background: '#fff', border: '1px solid rgba(0,0,0,.1)',
      borderRadius: 12, padding: '1.25rem 1rem',
      textAlign: 'center', display: 'flex',
      flexDirection: 'column', alignItems: 'center', gap: 8,
    }}>
      {/* QR code rendered here by the library */}
      <canvas ref={canvasRef} />

      <div style={{ fontSize: 13, fontWeight: 700, color: THEME.navy }}>
        {location}
      </div>
      <div style={{ fontSize: 10, color: '#6b6b6b' }}>
        {CONFIG.HOTEL_NAME}
      </div>
      <div style={{ fontSize: 9, color: '#9ca3af', wordBreak: 'break-all', maxWidth: 160 }}>
        {url}
      </div>
    </div>
  )
}

// ── QR codes content (rendered inside RequireAuth) ───────────
function QRContent() {
  const [siteUrl, setSiteUrl]   = useState(window.location.origin)
  const [libLoaded, setLibLoaded] = useState(false)
  const [libError, setLibError] = useState(false)

  // Dynamically load the qrcode.js library once on mount
  useEffect(() => {
    if (window.QRCode) { setLibLoaded(true); return }
    const script = document.createElement('script')
    script.src = 'https://cdn.jsdelivr.net/npm/qrcode/build/qrcode.min.js'
    script.onload = () => setLibLoaded(true)
    script.onerror = () => setLibError(true)
    document.head.appendChild(script)
  }, [])

  return (
    <div style={{ background: THEME.cream, minHeight: '100vh' }}>

      <Topbar
        title={`${CONFIG.HOTEL_NAME} — QR Codes`}
        subtitle={`Print-ready · ${CONFIG.LOCATIONS.length} locations`}
        links={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Admin',     href: '/admin' },
        ]}
      />

      <div style={{ padding: '1.25rem', maxWidth: 1100, margin: '0 auto' }}>

        {/* Info card */}
        <div style={{
          background: '#fff', border: '1px solid rgba(0,0,0,.1)',
          borderRadius: 14, padding: '1.25rem', marginBottom: '1.5rem',
        }}>
          <h2 style={{ fontSize: 15, marginBottom: 6 }}>How to use these QR codes</h2>
          <p style={{ fontSize: 13, color: '#6b6b6b', lineHeight: 1.6 }}>
            Each code links directly to the menu pre-tagged with the table or room.
            Guests scan with their phone camera — no app needed. The menu opens
            instantly with their location already selected, and their order is
            automatically labelled when they place it.
            <br /><br />
            <strong>Before printing:</strong> deploy your site, paste the live URL
            in the field below, and click Regenerate. Then print, cut, and laminate.
          </p>
        </div>

        {/* URL input + action buttons */}
        <div style={{
          display: 'flex', gap: 8, alignItems: 'center',
          marginBottom: '1.5rem', flexWrap: 'wrap',
        }}>
          <label style={{ fontSize: 13, color: '#6b6b6b', whiteSpace: 'nowrap' }}>
            Your site URL:
          </label>
          <input
            type="text"
            value={siteUrl}
            onChange={e => setSiteUrl(e.target.value)}
            style={{
              flex: 1, minWidth: 200, padding: '7px 10px',
              border: '1px solid rgba(0,0,0,.15)',
              borderRadius: 8, fontSize: 13,
            }}
          />
          <button
            onClick={() => setSiteUrl(s => s)} // triggers re-render so cards refresh
            style={{
              background: THEME.navy, color: '#fff', border: 'none',
              borderRadius: 8, padding: '7px 16px',
              fontSize: 13, fontWeight: 500, cursor: 'pointer',
            }}
          >
            Regenerate
          </button>
          <button
            onClick={() => window.print()}
            style={{
              background: 'none', border: '1px solid rgba(0,0,0,.15)',
              borderRadius: 8, padding: '7px 16px',
              fontSize: 13, cursor: 'pointer',
            }}
          >
            🖨 Print / PDF
          </button>
        </div>

        {/* Loading / error state */}
        {libError && (
          <p style={{ color: '#991b1b', fontSize: 13 }}>
            Couldn't load the QR code library. Check your internet connection and refresh the page.
          </p>
        )}
        {!libLoaded && !libError && (
          <p style={{ color: '#6b6b6b', fontSize: 13 }}>Loading QR library…</p>
        )}

        {/* QR code sections */}
        {libLoaded && SECTIONS.map(section => {
          const locations = CONFIG.LOCATIONS.filter(section.filter)
          if (!locations.length) return null

          return (
            <div key={section.label}>
              {/* Section heading */}
              <div style={{
                fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
                letterSpacing: '.6px', color: '#6b6b6b',
                margin: '1.5rem 0 10px', paddingBottom: 6,
                borderBottom: '1px solid rgba(0,0,0,.08)',
              }}>
                {section.label}
              </div>

              {/* Grid of QR cards */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(175px,1fr))',
                gap: 14, marginBottom: '1rem',
              }}>
                {locations.map(loc => (
                  <QRCard key={loc} location={loc} siteUrl={siteUrl} />
                ))}
              </div>
            </div>
          )
        })}

      </div>

      {/* Hide topbar and controls when printing */}
      <style>{`
        @media print {
          header, .no-print { display: none !important; }
          body { background: #fff; }
        }
      `}</style>

    </div>
  )
}

// ── Default export wraps content in the auth guard ───────────
export default function QRCodes() {
  return (
    <RequireAuth roles={['manager']}>
      <QRContent />
    </RequireAuth>
  )
}