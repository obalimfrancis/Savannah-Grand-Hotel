import { useState, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMenuItems } from '../hooks/useMenuItems'
import { useCart } from '../context/CartContext'
import { insertOrder } from '../lib/db'
import { CONFIG, formatPrice } from '../lib/supabase'
import { Spinner, Toast } from '../components/UI'

// ── Small pill badge shown on each card ──────────────────────
function Pill({ label, color, bg }) {
  return (
    <span style={{
      display: 'inline-block',
      fontSize: 11,
      fontWeight: 600,
      padding: '3px 8px',
      borderRadius: 20,
      background: bg,
      color: color,
      marginRight: 4,
      marginTop: 4,
    }}>
      {label}
    </span>
  )
}

// ── Individual menu item card ─────────────────────────────────
function MenuCard({ item, onAdd }) {
  const pills = []
  if (item.is_vegetarian)  pills.push({ label: 'Vegetarian',          bg: '#e6f9f0', color: '#0a7c4e' })
  if (item.is_popular)     pills.push({ label: '⭐ Popular',           bg: '#fff4e0', color: '#b45309' })
  if (item.is_chefs_pick)  pills.push({ label: "Chef's Special",      bg: '#f3e8ff', color: '#7c3aed' })
  if (item.is_new)         pills.push({ label: '✦ New',               bg: '#e0f2fe', color: '#0369a1' })
  if (item.is_gluten_free) pills.push({ label: 'Gluten-Free Option',  bg: '#fef9c3', color: '#854d0e' })

  return (
    <div style={{
      background: '#fff',
      borderRadius: 16,
      overflow: 'hidden',
      boxShadow: '0 1px 4px rgba(0,0,0,.08)',
      opacity: item.available ? 1 : 0.5,
      pointerEvents: item.available ? 'auto' : 'none',
      display: 'flex',
      flexDirection: 'column',
    }}>

      {/* ── Photo area ── */}
      <div style={{ position: 'relative', height: 180, background: '#f0ede6', flexShrink: 0 }}>
        {item.image_url ? (
          <img
            src={item.image_url}
            alt={item.name}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          <div style={{
            width: '100%', height: '100%',
            display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontSize: 52,
          }}>
            {item.categories?.emoji || '🍽'}
          </div>
        )}

        {/* Popular badge overlaid on photo */}
        {item.is_popular && (
          <div style={{
            position: 'absolute', top: 12, left: 12,
            background: '#e67e22', color: '#fff',
            fontSize: 11, fontWeight: 700,
            padding: '4px 10px', borderRadius: 20,
          }}>
            ⭐ Popular
          </div>
        )}

        {/* New badge — only shown if not already showing Popular */}
        {item.is_new && !item.is_popular && (
          <div style={{
            position: 'absolute', top: 12, left: 12,
            background: '#0f766e', color: '#fff',
            fontSize: 11, fontWeight: 700,
            padding: '4px 10px', borderRadius: 20,
          }}>
            ✦ New
          </div>
        )}

        {/* Unavailable overlay */}
        {!item.available && (
          <div style={{
            position: 'absolute', inset: 0,
            background: 'rgba(0,0,0,.45)',
            display: 'flex', alignItems: 'center',
            justifyContent: 'center',
            color: '#fff', fontWeight: 600, fontSize: 14,
          }}>
            Currently unavailable
          </div>
        )}
      </div>

      {/* ── Card body ── */}
      <div style={{
        padding: '14px 14px 12px',
        flex: 1, display: 'flex', flexDirection: 'column',
      }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: '#1c1c1c', marginBottom: 4 }}>
          {item.name}
        </div>
        <div style={{
          fontSize: 12, color: '#6b6b6b',
          lineHeight: 1.5, marginBottom: 8, flex: 1,
        }}>
          {item.description}
        </div>

        {/* Dietary / label pills */}
        {pills.length > 0 && (
          <div style={{ marginBottom: 10 }}>
            {pills.map(p => <Pill key={p.label} {...p} />)}
          </div>
        )}

        {/* Price row */}
        <div style={{
          display: 'flex', alignItems: 'flex-end',
          justifyContent: 'space-between', marginTop: 'auto',
        }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#1c1c1c' }}>
              {formatPrice(item.price)}
            </div>
            <div style={{
              fontSize: 11, color: '#9ca3af',
              marginTop: 3, display: 'flex', gap: 10,
            }}>
              {item.prep_time && <span>🕐 {item.prep_time}</span>}
              {item.calories  && <span>🔥 {item.calories} cal</span>}
            </div>
          </div>

          {item.available && (
            <button
              onClick={() => onAdd(item)}
              style={{
                width: 38, height: 38, borderRadius: '50%',
                background: '#e67e22', color: '#fff',
                border: 'none', fontSize: 24,
                cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 2px 8px rgba(230,126,34,.4)',
                flexShrink: 0,
              }}
            >
              +
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Main Menu page ───────────────────────────────────────────
export default function Menu() {
  const [params]  = useSearchParams()
  const tableRef  = params.get('table') || 'Walk-in'

  const { items, categories, loading, error } = useMenuItems()
  const {
    cart, addItem, removeItem, increment, decrement,
    clearCart, totalQty, totalPrice,
  } = useCart()

  const [activeTab,  setActiveTab]  = useState(null)   // null = All Items
  const [search,     setSearch]     = useState('')
  const [sheetOpen,  setSheetOpen]  = useState(false)
  const [notes,      setNotes]      = useState('')
  const [placing,    setPlacing]    = useState(false)
  const [orderId,    setOrderId]    = useState(null)
  const [toast,      setToast]      = useState(null)
  const [callSent,   setCallSent]   = useState(false)

  // Filter by active tab and/or search query
  const visibleItems = useMemo(() => {
    let filtered = items
    if (activeTab) {
      filtered = filtered.filter(i => i.categories?.name === activeTab)
    }
    if (search.trim()) {
      const q = search.toLowerCase()
      filtered = filtered.filter(i =>
        i.name.toLowerCase().includes(q) ||
        (i.description || '').toLowerCase().includes(q)
      )
    }
    return filtered
  }, [items, activeTab, search])

  function handleAdd(item) {
    addItem(item)
    setToast(item.name + ' added to order')
  }

  async function handlePlaceOrder() {
    if (!cart.length) return
    setPlacing(true)
    try {
      const order = await insertOrder(tableRef, cart, notes)
      clearCart()
      setNotes('')
      setOrderId(order.id)
    } catch {
      setToast('Order failed — please ask a staff member.')
    } finally {
      setPlacing(false)
    }
  }

  function handleRequestCall() {
    setCallSent(true)
    setToast('Front desk notified — we will call you shortly.')
  }

  if (loading) return <Spinner />
  if (error) return (
    <p style={{ padding: '2rem', textAlign: 'center', color: '#999' }}>
      Menu unavailable. Please ask a staff member.
    </p>
  )

  return (
    <div style={{
      background: '#f5f3ef',
      minHeight: '100vh',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    }}>

      {/* ── Top navigation bar ── */}
      <div style={{
        background: '#fff',
        padding: '14px 16px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        borderBottom: '1px solid #f0ede6',
        position: 'sticky', top: 0, zIndex: 30,
      }}>
        {/* Hotel brand */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: '#e67e22',
            display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontSize: 18,
          }}>
            🏨
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#1c1c1c', lineHeight: 1.2 }}>
              {CONFIG.HOTEL_NAME}
            </div>
            <div style={{ fontSize: 11, color: '#9ca3af' }}>Room Service</div>
          </div>
        </div>

        {/* Location pill */}
        <div style={{
          background: '#f5f3ef', borderRadius: 20,
          padding: '6px 14px',
          display: 'flex', alignItems: 'center', gap: 6,
          fontSize: 13, fontWeight: 500, color: '#374151',
        }}>
          📍 {tableRef}
        </div>

        {/* Cart button */}
        <button
          onClick={() => totalQty > 0 && setSheetOpen(true)}
          style={{
            background: '#e67e22', color: '#fff',
            border: 'none', borderRadius: 20,
            padding: '8px 16px',
            fontSize: 13, fontWeight: 600,
            cursor: totalQty > 0 ? 'pointer' : 'default',
            opacity: totalQty > 0 ? 1 : 0.55,
            display: 'flex', alignItems: 'center', gap: 6,
          }}
        >
          🛒 Cart{totalQty > 0 ? ` (${totalQty})` : ''}
        </button>
      </div>

      {/* ── Search bar ── */}
      <div style={{
        padding: '12px 16px',
        background: '#fff',
        borderBottom: '1px solid #f0ede6',
      }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          background: '#f5f3ef', borderRadius: 30,
          padding: '10px 16px',
        }}>
          <span style={{ fontSize: 16, color: '#9ca3af' }}>🔍</span>
          <input
            type="text"
            placeholder="Search menu items..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{
              flex: 1, border: 'none', background: 'none',
              fontSize: 14, color: '#374151', outline: 'none',
            }}
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              style={{
                background: 'none', border: 'none',
                cursor: 'pointer', color: '#9ca3af', fontSize: 16,
              }}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* ── Category pills ── */}
      <div style={{
        display: 'flex', gap: 8, overflowX: 'auto',
        padding: '12px 16px', background: '#fff',
        scrollbarWidth: 'none', borderBottom: '1px solid #f0ede6',
      }}>
        {/* All items pill */}
        <button
          onClick={() => setActiveTab(null)}
          style={{
            flex: '0 0 auto', padding: '8px 16px',
            borderRadius: 30, fontSize: 13, fontWeight: 600,
            border: 'none', cursor: 'pointer',
            background: activeTab === null ? '#e67e22' : '#f5f3ef',
            color:      activeTab === null ? '#fff'    : '#374151',
            display: 'flex', alignItems: 'center', gap: 6,
            whiteSpace: 'nowrap',
          }}
        >
          🍽 All Items
        </button>

        {categories.map(cat => {
          const count    = items.filter(i => i.categories?.name === cat.name && i.available).length
          const isActive = activeTab === cat.name
          return (
            <button
              key={cat.id}
              onClick={() => setActiveTab(cat.name)}
              style={{
                flex: '0 0 auto', padding: '8px 16px',
                borderRadius: 30, fontSize: 13, fontWeight: 600,
                border: 'none', cursor: 'pointer',
                background: isActive ? '#e67e22' : '#f5f3ef',
                color:      isActive ? '#fff'    : '#374151',
                display: 'flex', alignItems: 'center', gap: 6,
                whiteSpace: 'nowrap',
              }}
            >
              {cat.emoji} {cat.name}
              <span style={{
                background: isActive ? 'rgba(255,255,255,.3)' : 'rgba(0,0,0,.1)',
                borderRadius: 10, padding: '1px 7px', fontSize: 11,
              }}>
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {/* ── Item count + Request a call ── */}
      <div style={{
        padding: '12px 16px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <span style={{ fontSize: 13, color: '#6b6b6b', fontWeight: 500 }}>
          {visibleItems.length} item{visibleItems.length !== 1 ? 's' : ''} available
        </span>
        <button
          onClick={handleRequestCall}
          disabled={callSent}
          style={{
            background: callSent ? '#d1fae5' : '#fff',
            border: '1px solid ' + (callSent ? '#6ee7b7' : '#e5e7eb'),
            borderRadius: 20, padding: '6px 14px',
            fontSize: 12, fontWeight: 600,
            color: callSent ? '#065f46' : '#374151',
            cursor: callSent ? 'default' : 'pointer',
            display: 'flex', alignItems: 'center', gap: 5,
          }}
        >
          {callSent ? '✓ Front desk notified' : '📞 Request a call'}
        </button>
      </div>

      {/* ── Menu card grid ── */}
      <div style={{ padding: '0 16px 120px' }}>
        {visibleItems.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 0', color: '#9ca3af' }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>🔍</div>
            <p style={{ fontSize: 14 }}>
              No items found. Try a different search or category.
            </p>
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: 16,
          }}>
            {visibleItems.map(item => (
              <MenuCard key={item.id} item={item} onAdd={handleAdd} />
            ))}
          </div>
        )}
      </div>

      {/* ── Sticky cart bar ── */}
      {totalQty > 0 && !sheetOpen && (
        <div
          onClick={() => setSheetOpen(true)}
          style={{
            position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 40,
            background: '#e67e22', color: '#fff',
            padding: '16px 20px', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            boxShadow: '0 -4px 20px rgba(0,0,0,.15)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              background: 'rgba(255,255,255,.25)',
              borderRadius: 8, padding: '2px 8px',
              fontSize: 13, fontWeight: 700,
            }}>
              {totalQty}
            </div>
            <span style={{ fontSize: 14, fontWeight: 600 }}>View your order</span>
          </div>
          <span style={{ fontSize: 15, fontWeight: 700 }}>
            {formatPrice(totalPrice)}
          </span>
        </div>
      )}

      {/* ── Cart bottom sheet ── */}
      {sheetOpen && (
        <div
          onClick={e => { if (e.target === e.currentTarget) setSheetOpen(false) }}
          style={{
            position: 'fixed', inset: 0, zIndex: 50,
            background: 'rgba(0,0,0,.5)',
            display: 'flex', alignItems: 'flex-end',
          }}
        >
          <div style={{
            background: '#fff',
            borderRadius: '24px 24px 0 0',
            padding: '20px 16px 32px',
            width: '100%',
            maxHeight: '85vh',
            overflowY: 'auto',
          }}>
            {/* Drag handle */}
            <div style={{
              width: 40, height: 4, borderRadius: 2,
              background: '#e5e7eb', margin: '0 auto 20px',
            }} />

            {!orderId ? (
              <>
                {/* Sheet heading */}
                <div style={{
                  display: 'flex', justifyContent: 'space-between',
                  alignItems: 'center', marginBottom: 20,
                }}>
                  <h2 style={{ fontSize: 18, fontWeight: 700 }}>Your order</h2>
                  <span style={{ fontSize: 12, color: '#9ca3af' }}>{tableRef}</span>
                </div>

                {/* Cart line items */}
                {cart.map(item => (
                  <div key={item.id} style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    padding: '12px 0',
                    borderBottom: '1px solid #f5f3ef',
                  }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 600 }}>
                        {item.name}
                      </div>
                      <div style={{ fontSize: 13, color: '#6b6b6b', marginTop: 2 }}>
                        {formatPrice(item.price)} each
                      </div>
                    </div>

                    {/* Quantity controls */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <button onClick={() => decrement(item.id)} style={qtyBtn}>−</button>
                      <span style={{
                        fontSize: 15, fontWeight: 700,
                        minWidth: 20, textAlign: 'center',
                      }}>
                        {item.qty}
                      </span>
                      <button onClick={() => increment(item.id)} style={qtyBtn}>+</button>
                    </div>

                    <div style={{
                      fontSize: 14, fontWeight: 700,
                      minWidth: 70, textAlign: 'right',
                    }}>
                      {formatPrice(item.price * item.qty)}
                    </div>

                    <button
                      onClick={() => removeItem(item.id)}
                      style={{
                        background: 'none', border: 'none',
                        color: '#ef4444', cursor: 'pointer',
                        fontSize: 18, padding: '0 4px',
                      }}
                    >
                      ✕
                    </button>
                  </div>
                ))}

                {/* Order total */}
                <div style={{
                  display: 'flex', justifyContent: 'space-between',
                  padding: '16px 0',
                  borderTop: '2px solid #f5f3ef',
                  marginTop: 4,
                  fontSize: 16, fontWeight: 700,
                }}>
                  <span>Total</span>
                  <span>{formatPrice(totalPrice)}</span>
                </div>

                {/* Special requests input */}
                <div style={{ marginBottom: 12 }}>
                  <label style={{
                    fontSize: 13, fontWeight: 600, color: '#374151',
                    display: 'block', marginBottom: 6,
                  }}>
                    Special requests
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    placeholder="E.g. no onions, extra sauce, allergies…"
                    style={{
                      width: '100%', padding: '10px 14px',
                      border: '1.5px solid #e5e7eb',
                      borderRadius: 12, fontSize: 14, outline: 'none',
                    }}
                  />
                </div>

                {/* Request a call card */}
                <div style={{
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  borderRadius: 12, padding: '12px 14px',
                  marginBottom: 16,
                  display: 'flex', alignItems: 'center', gap: 12,
                }}>
                  <span style={{ fontSize: 22 }}>📞</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#1e40af' }}>
                      Need to speak to someone?
                    </div>
                    <div style={{ fontSize: 12, color: '#3b82f6', marginTop: 1 }}>
                      We'll call your room shortly.
                    </div>
                  </div>
                  <button
                    onClick={handleRequestCall}
                    disabled={callSent}
                    style={{
                      background: callSent ? '#d1fae5' : '#1d4ed8',
                      color: callSent ? '#065f46' : '#fff',
                      border: 'none', borderRadius: 8,
                      padding: '6px 12px',
                      fontSize: 12, fontWeight: 600,
                      cursor: callSent ? 'default' : 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    {callSent ? '✓ Notified' : 'Call me'}
                  </button>
                </div>

                {/* Place order button */}
                <button
                  onClick={handlePlaceOrder}
                  disabled={placing}
                  style={{
                    width: '100%', padding: 16,
                    background: '#e67e22', color: '#fff',
                    border: 'none', borderRadius: 16,
                    fontSize: 16, fontWeight: 700,
                    cursor: placing ? 'default' : 'pointer',
                    opacity: placing ? 0.7 : 1,
                    boxShadow: '0 4px 14px rgba(230,126,34,.35)',
                  }}
                >
                  {placing ? 'Placing order…' : `Place order · ${formatPrice(totalPrice)}`}
                </button>
              </>
            ) : (
              /* ── Success confirmation ── */
              <div style={{ textAlign: 'center', padding: '2rem 1rem' }}>
                <div style={{
                  width: 80, height: 80, borderRadius: '50%',
                  background: '#d1fae5',
                  display: 'flex', alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 40, margin: '0 auto 1.25rem',
                }}>
                  ✅
                </div>
                <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>
                  Order received!
                </h2>
                <p style={{ fontSize: 14, color: '#6b6b6b', lineHeight: 1.6 }}>
                  Your food is being prepared. We'll bring it to {tableRef} shortly.
                </p>
                <p style={{ fontSize: 13, color: '#9ca3af', marginTop: 8 }}>
                  Order #{orderId} · Est. {CONFIG.PREP_TIME}
                </p>
                <button
                  onClick={() => { setSheetOpen(false); setOrderId(null) }}
                  style={{
                    marginTop: '1.5rem', width: '100%', padding: 14,
                    background: '#f5f3ef', border: 'none',
                    borderRadius: 12, fontSize: 14, fontWeight: 600,
                    cursor: 'pointer', color: '#374151',
                  }}
                >
                  Back to menu
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </div>
  )
}

// Quantity +/− button style used in the cart sheet
const qtyBtn = {
  width: 32, height: 32, borderRadius: '50%',
  border: '1.5px solid #e5e7eb',
  background: '#fff', cursor: 'pointer',
  display: 'flex', alignItems: 'center',
  justifyContent: 'center',
  fontSize: 18, fontWeight: 500, color: '#374151',
}