import { useState, useEffect } from 'react'
import { useOrders } from '../hooks/useOrders'
import { updateOrderStatus } from '../lib/db'
import { CONFIG, formatPrice, minutesAgo, isToday } from '../lib/supabase'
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
  const { orders, loading, newOrderAlert, refresh } = useOrders()
  const [filter, setFilter]   = useState('all')
  const [toast, setToast]     = useState(null)
  const [soundOn, setSoundOn] = useState(true)

  // Play a beep and show a toast when a new order arrives
  useEffect(() => {
    if (!newOrderAlert) return
    setToast(`New order #${newOrderAlert.id} from ${newOrderAlert.table_ref}!`)
    if (soundOn && 'AudioContext' in window) {
      try {
        const ctx  = new AudioContext()
        const osc  = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.connect(gain); gain.connect(ctx.destination)
        osc.frequency.value = 880; gain.gain.value = 0.15
        osc.start(); osc.stop(ctx.currentTime + 0.15)
      } catch (_) {}
    }
  }, [newOrderAlert, soundOn])

  async function advance(id, newStatus) {
    try {
      await updateOrderStatus(id, newStatus)
      refresh()
    } catch {
      setToast('Could not update order. Please try again.')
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
    <div style={{ background: '#f0ede6', minHeight: '100vh' }}>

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
              background: filter === f ? '#1a3a2a' : '#fff',
              color:      filter === f ? '#fff'    : '#6b6b6b',
              border:    `1px solid ${filter === f ? '#1a3a2a' : 'rgba(0,0,0,.1)'}`,
            }}>
              {f === 'all' ? 'All orders' : f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
          <button
            onClick={() => setSoundOn(s => !s)}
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

      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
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