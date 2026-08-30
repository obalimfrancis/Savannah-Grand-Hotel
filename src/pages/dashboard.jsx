import { useState, useEffect, useRef } from 'react'
import { useOrders } from '../hooks/useOrders'
import { useCallRequests } from '../hooks/useCallRequests'
import { updateOrderStatus, acknowledgeCallRequest } from '../lib/db'
import { CONFIG, formatPrice, minutesAgo, isToday } from '../lib/supabase'
import { THEME } from '../lib/theme'
import { Topbar, RequireAuth, Spinner, Badge, StatCard, Toast } from '../components/UI'

const STAGES     = ['new', 'preparing', 'ready', 'done']
const NEXT_LABEL = { new: 'Start preparing', preparing: 'Mark ready', ready: 'Mark delivered' }
const NEXT_BG    = { new: '#fef3c7', preparing: '#d1fae5', ready: '#f3f4f6' }
const NEXT_COLOR = { new: '#92400e', preparing: '#065f46', ready: '#374151' }
const COL_LABEL  = { new: 'New', preparing: 'Preparing', ready: 'Ready', done: 'Completed' }

// ── Order card ───────────────────────────────────────────────
function OrderCard({ order, onAdvance }) {
  const mins       = minutesAgo(order.created_at)
  const timeLabel  = mins < 1 ? 'Just now' : `${mins} min ago`
  const isLate     = mins > 30 && order.status !== 'done'
  const nextStatus = STAGES[STAGES.indexOf(order.status) + 1]
  const borderColor = {
    new: '#ef4444', preparing: '#f59e0b', ready: '#10b981', done: '#d1d5db',
  }[order.status]

  return (
    <div style={{
      background: '#fff',
      border: '1px solid rgba(0,0,0,.1)',
      borderLeft: `3px solid ${borderColor}`,
      borderRadius: 12, padding: 14, marginBottom: 10,
      opacity: order.status === 'done' ? 0.6 : 1,
    }}>
      {/* Card header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span style={{ fontSize: 14, fontWeight: 700 }}>
          #{order.id} · {order.table_ref}
        </span>
        <span style={{
          fontSize: 11, fontWeight: isLate ? 600 : 400,
          color: isLate ? '#ef4444' : '#6b6b6b',
        }}>
          {timeLabel}
        </span>
      </div>

      {/* Line items */}
      <div style={{ fontSize: 13, color: '#6b6b6b', lineHeight: 1.7, marginBottom: 10 }}>
        {(order.order_items || []).map(li => (
          <div key={li.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>{li.quantity > 1 ? `${li.quantity}× ` : ''}{li.item_name}</span>
            <span>{formatPrice(li.item_price * li.quantity)}</span>
          </div>
        ))}
      </div>

      {/* Special notes */}
      {order.notes && (
        <div style={{
          fontSize: 12, color: '#92400e', background: '#fef3c7',
          padding: '5px 8px', borderRadius: 6, marginBottom: 10,
        }}>
          📝 {order.notes}
        </div>
      )}

      {/* Footer: total + action button */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>{formatPrice(order.total)}</span>
        {nextStatus ? (
          <button
            onClick={() => onAdvance(order.id, nextStatus)}
            style={{
              padding: '6px 12px', borderRadius: 6,
              fontSize: 12, fontWeight: 600, border: 'none', cursor: 'pointer',
              background: NEXT_BG[order.status],
              color: NEXT_COLOR[order.status],
            }}
          >
            {NEXT_LABEL[order.status]}
          </button>
        ) : (
          <Badge status="done" />
        )}
      </div>
    </div>
  )
}

// ── Dashboard content (rendered inside RequireAuth) ──────────
function DashboardContent() {
  const { orders, loading, error, newOrderAlert, refresh } = useOrders()
  const { calls, newCallAlert, refresh: refreshCalls } = useCallRequests()
  const [filter, setFilter]   = useState('all')
  const [toast, setToast]     = useState(null)
  const [soundOn, setSoundOn] = useState(true)
  const audioCtxRef = useRef(null)

  function getAudioContext() {
    if (!('AudioContext' in window)) return null
    if (!audioCtxRef.current) audioCtxRef.current = new AudioContext()
    return audioCtxRef.current
  }

  function playAlertBeep(frequency = 880) {
    const ctx = getAudioContext()
    if (!ctx) return
    const ring = () => {
      // Two short beeps — easier to notice than one, and distinct
      // from the single confirmation-style beeps elsewhere.
      ;[0, 0.22].forEach(offset => {
        const osc  = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.connect(gain); gain.connect(ctx.destination)
        osc.frequency.value = frequency
        gain.gain.value = 0.15
        osc.start(ctx.currentTime + offset)
        osc.stop(ctx.currentTime + offset + 0.15)
      })
    }
    // Browsers suspend AudioContexts created/left idle without a user
    // gesture — resume before every play so the beep isn't silently dropped.
    if (ctx.state === 'suspended') ctx.resume().then(ring).catch(() => {})
    else ring()
  }

  // Unlock audio on the first click/keypress anywhere on the page —
  // required by browser autoplay policy before any sound can play.
  useEffect(() => {
    const unlock = () => getAudioContext()?.resume().catch(() => {})
    document.addEventListener('pointerdown', unlock)
    document.addEventListener('keydown', unlock)
    return () => {
      document.removeEventListener('pointerdown', unlock)
      document.removeEventListener('keydown', unlock)
    }
  }, [])

  // Shared alert path for anything the front desk needs to notice right
  // away (new orders, call requests): a loud toast, a beep, a flashing
  // tab title, and — if permitted and the tab isn't focused — a desktop
  // notification, so staff notice even if they're looking away.
  function fireFrontDeskAlert(message, { frequency = 880, notifTitle = CONFIG.HOTEL_NAME } = {}) {
    setToast({ message, urgent: true })

    if (soundOn) playAlertBeep(frequency)

    if (soundOn && document.hidden && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(notifTitle, { body: message })
      } catch {}
    }

    if (document.hidden) {
      const baseTitle = document.title
      let flashOn = false
      const flashTimer = window.setInterval(() => {
        document.title = flashOn ? baseTitle : `${notifTitle} 🔔`
        flashOn = !flashOn
      }, 1000)
      const stop = () => {
        window.clearInterval(flashTimer)
        document.title = baseTitle
        document.removeEventListener('visibilitychange', stop)
      }
      document.addEventListener('visibilitychange', stop)
      window.setTimeout(stop, 6000)
    }
  }

  // New order arrived
  useEffect(() => {
    if (!newOrderAlert) return
    fireFrontDeskAlert(
      `New order #${newOrderAlert.id} from ${newOrderAlert.table_ref}!`,
      { frequency: 880, notifTitle: `🔔 New order — ${CONFIG.HOTEL_NAME}` }
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newOrderAlert])

  // Guest requested a call — same alert path, a lower/distinct tone so
  // staff can tell the two apart without looking at the screen.
  useEffect(() => {
    if (!newCallAlert) return
    fireFrontDeskAlert(
      `📞 ${newCallAlert.table_ref} requested a call!`,
      { frequency: 587, notifTitle: `📞 Call request — ${CONFIG.HOTEL_NAME}` }
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newCallAlert])

  // "Alerts on" is a real user gesture — the right place to ask for
  // desktop-notification permission (browsers won't grant it otherwise).
  function toggleSound() {
    setSoundOn(s => {
      const next = !s
      if (next && 'Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission()
      }
      return next
    })
  }

  async function advance(id, newStatus) {
    try {
      await updateOrderStatus(id, newStatus)
      refresh()
    } catch {
      setToast({ message: 'Could not update order. Please try again.' })
    }
  }

  async function handleAcknowledgeCall(id) {
    try {
      await acknowledgeCallRequest(id)
      refreshCalls()
    } catch {
      setToast({ message: 'Could not update call request. Please try again.' })
    }
  }

  if (loading) return <Spinner />

  // Compute stats
  const newCount    = orders.filter(o => o.status === 'new').length
  const prepCount   = orders.filter(o => o.status === 'preparing').length
  const readyCount  = orders.filter(o => o.status === 'ready').length
  const todayOrders = orders.filter(o => isToday(o.created_at))
  const todayRev    = todayOrders.filter(o => o.status === 'done').reduce((s, o) => s + o.total, 0)

  const filtered = filter === 'all' ? orders : orders.filter(o => o.status === filter)

  return (
    <div style={{ background: THEME.cream, minHeight: '100vh' }}>

      <Topbar
        title={`${CONFIG.HOTEL_NAME} — Orders`}
        subtitle={
          <>
            <span style={{
              display: 'inline-block', width: 8, height: 8,
              borderRadius: '50%', background: '#10b981', marginRight: 6,
            }} />
            Live updates
          </>
        }
        links={[
          { label: 'Menu admin', href: '/admin' },
          { label: 'QR codes',  href: '/qrcodes' },
        ]}
      />

      <div style={{ padding: '1.25rem', maxWidth: 1200, margin: '0 auto' }}>

        {/* Error banner — shown when orders couldn't be loaded */}
        {error && (
          <div style={{
            background: '#fee2e2', color: '#991b1b',
            fontSize: 13, padding: '10px 12px', borderRadius: 8,
            marginBottom: '1.25rem',
          }}>
            Couldn't load orders: {error.message || 'unknown error'}. Check your connection and try refreshing.
          </div>
        )}

        {/* Call requests — guests tapping "Request a call" on the menu */}
        {calls.length > 0 && (
          <div style={{
            background: '#eef2f7', border: '1px solid #c7d2e3',
            borderRadius: 12, padding: '12px 14px', marginBottom: '1.25rem',
          }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: THEME.navy, marginBottom: 8 }}>
              📞 {calls.length} call request{calls.length !== 1 ? 's' : ''} waiting
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {calls.map(call => (
                <div key={call.id} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  fontSize: 13, color: THEME.navyDeep,
                }}>
                  <span>
                    {call.table_ref} · {minutesAgo(call.created_at) < 1 ? 'just now' : `${minutesAgo(call.created_at)} min ago`}
                  </span>
                  <button
                    onClick={() => handleAcknowledgeCall(call.id)}
                    style={{
                      background: THEME.navy, color: '#fff', border: 'none',
                      borderRadius: 6, padding: '4px 10px',
                      fontSize: 12, fontWeight: 600, cursor: 'pointer',
                    }}
                  >
                    Mark handled
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Stats row */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px,1fr))',
          gap: 12, marginBottom: '1.5rem',
        }}>
          <StatCard label="New orders"       value={newCount}              sub="awaiting prep"      color={newCount > 0 ? '#ef4444' : undefined} />
          <StatCard label="In progress"      value={prepCount}             sub="being prepared" />
          <StatCard label="Ready to deliver" value={readyCount}            sub="waiting at pass"    color={readyCount > 0 ? '#10b981' : undefined} />
          <StatCard label="Revenue today"    value={formatPrice(todayRev)} sub={`${todayOrders.length} orders placed`} />
        </div>

        {/* Filter buttons */}
        <div style={{
          display: 'flex', gap: 8,
          marginBottom: '1.25rem', flexWrap: 'wrap', alignItems: 'center',
        }}>
          {['all', 'new', 'preparing', 'ready', 'done'].map(f => (
            <button key={f} onClick={() => setFilter(f)} style={{
              padding: '6px 14px', borderRadius: 20,
              fontSize: 13, fontWeight: 500, cursor: 'pointer',
              background: filter === f ? THEME.navy : '#fff',
              color:      filter === f ? '#fff'      : THEME.muted,
              border:    `1px solid ${filter === f ? THEME.navy : 'rgba(0,0,0,.1)'}`,
            }}>
              {f === 'all' ? 'All orders' : f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
          <button
            onClick={toggleSound}
            style={{
              marginLeft: 'auto', fontSize: 12, color: '#6b6b6b',
              background: 'none', border: 'none', cursor: 'pointer',
            }}
          >
            {soundOn ? '🔔 Alerts on' : '🔕 Alerts off'}
          </button>
        </div>

        {/* Kanban columns (all) or flat list (filtered) */}
        {filter === 'all' ? (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px,1fr))',
            gap: 12,
          }}>
            {STAGES.map(status => {
              const group = orders.filter(o => o.status === status)
              return (
                <div key={status}>
                  {/* Column heading */}
                  <div style={{
                    fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
                    letterSpacing: '.6px', color: '#6b6b6b',
                    marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6,
                  }}>
                    {COL_LABEL[status]}
                    <span style={{
                      background: 'rgba(0,0,0,.08)', borderRadius: 10,
                      padding: '1px 7px', fontSize: 11,
                    }}>
                      {group.length}
                    </span>
                  </div>
                  {group.length === 0
                    ? <div style={{ fontSize: 13, color: '#6b6b6b', textAlign: 'center', padding: '1rem 0' }}>—</div>
                    : group.map(order => (
                        <OrderCard key={order.id} order={order} onAdvance={advance} />
                      ))
                  }
                </div>
              )
            })}
          </div>
        ) : (
          <div>
            {filtered.length === 0
              ? <p style={{ fontSize: 14, color: '#6b6b6b' }}>No orders in this stage.</p>
              : filtered.map(order => (
                  <OrderCard key={order.id} order={order} onAdvance={advance} />
                ))
            }
          </div>
        )}

      </div>

      {toast && <Toast message={toast.message} urgent={toast.urgent} onDone={() => setToast(null)} />}
    </div>
  )
}

// ── Default export wraps content in the auth guard ───────────
export default function Dashboard() {
  return (
    <RequireAuth>
      <DashboardContent />
    </RequireAuth>
  )
}