import { useState, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMenuItems } from '../hooks/useMenuItems'
import { useCart } from '../context/CartContext'
import { insertOrder, insertCallRequest } from '../lib/db'
import { CONFIG, formatPrice } from '../lib/supabase'
import { Spinner, Toast } from '../components/UI'

// ── Theme — lifted from the printed in-room dining menu ───────
// (deep navy + gold, black type, understated small-caps tags)
const THEME = {
  navy:     '#0f2c56',
  navyDeep: '#0a2040',
  gold:     '#d6a445',
  goldDeep: '#b8862c',
  cream:    '#f8f7f3',
  text:     '#1a1a1a',
  muted:    '#6b7280',
  divider:  '#e5e7eb',
  tagBlue:  '#2f5fa8',
}

// ── Dietary / label tags — small-caps text joined by "·", the way
// the printed menu marks "V · POPULAR" rather than colored pills ──
function DietaryTags({ item }) {
  const tags = []
  if (item.is_vegetarian)  tags.push('V')
  if (item.is_gluten_free) tags.push('GF')
  if (item.is_chefs_pick)  tags.push("Chef's Pick")
  if (item.is_new)         tags.push('New')
  if (item.is_popular)     tags.push('Popular')

  if (!tags.length) return null

  return (
    <div style={{
      fontSize: 11, fontWeight: 700, color: THEME.tagBlue,
      textTransform: 'uppercase', letterSpacing: '.4px',
      marginBottom: 10,
    }}>
      {tags.join('  ·  ')}
    </div>
  )
}

// ── Individual menu item card ─────────────────────────────────
function MenuCard({ item, onAdd }) {
  return (
    <div style={{
      background: '#fff',
      borderRadius: 16,
      overflow: 'hidden',
      boxShadow: '0 1px 4px rgba(15,44,86,.08)',
      opacity: item.available ? 1 : 0.5,
      pointerEvents: item.available ? 'auto' : 'none',
      display: 'flex',
      flexDirection: 'column',
    }}>

      {/* ── Photo area ── */}
      <div style={{ position: 'relative', height: 180, background: '#eef1f5', flexShrink: 0 }}>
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

        {/* Unavailable overlay */}
        {!item.available && (
          <div style={{
            position: 'absolute', inset: 0,
            background: 'rgba(10,32,64,.55)',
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
        <div style={{ fontSize: 15, fontWeight: 700, color: THEME.text, marginBottom: 4 }}>
          {item.name}
        </div>
        <div style={{
          fontSize: 12, color: THEME.muted,
          lineHeight: 1.5, marginBottom: 8, flex: 1,
        }}>
          {item.description}
        </div>

        <DietaryTags item={item} />

        {/* Price row */}
        <div style={{
          display: 'flex', alignItems: 'flex-end',
          justifyContent: 'space-between', marginTop: 'auto',
        }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, color: THEME.text }}>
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
                background: THEME.gold, color: THEME.navyDeep,
                border: 'none', fontSize: 24, fontWeight: 700,
                cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 2px 8px rgba(214,164,69,.45)',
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

// Grid layout shared by the flat view and each grouped section
const gridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
  gap: 16,
}

// Section heading style — bold navy caps + underline, echoing the
// printed menu's "BREAKFAST / MAINS / DRINKS" section headers
const sectionHeadingStyle = {
  fontSize: 13, fontWeight: 800, color: THEME.navy,
  textTransform: 'uppercase', letterSpacing: '1px',
  paddingBottom: 8, marginBottom: 14,
  borderBottom: `2px solid ${THEME.navy}`,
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
  const [callSending, setCallSending] = useState(false)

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

  // Browsing "All Items" with no search — group into sections by
  // category (in menu order) instead of one flat grid, matching the
  // printed menu's BREAKFAST / MAINS / DRINKS / DESSERTS layout.
  const isGroupedView = activeTab === null && !search.trim()
  const groupedSections = useMemo(() => {
    if (!isGroupedView) return null
    return categories
      .map(cat => ({
        category: cat,
        items: items.filter(i => i.categories?.name === cat.name),
      }))
      .filter(section => section.items.length > 0)
  }, [isGroupedView, categories, items])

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

  async function handleRequestCall() {
    if (callSent || callSending) return
    setCallSending(true)
    try {
      await insertCallRequest(tableRef)
      setCallSent(true)
      setToast('Front desk notified — we will call you shortly.')
    } catch {
      setToast("Couldn't reach the front desk — please try again or visit reception.")
    } finally {
      setCallSending(false)
    }
  }

  if (loading) return <Spinner />

  return (
    <div style={{
      background: THEME.cream,
      minHeight: '100vh',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    }}>

      {/* ── Top navigation bar ── */}
      {/* Only two items ever share this row (brand, cart) — the table/room
          location is folded into the subtitle instead of a third competing
          pill, so it can never get pushed off-screen on narrow phones. */}
      <div style={{
        background: THEME.navy,
        padding: '14px 16px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: 12,
        position: 'sticky', top: 0, zIndex: 30,
      }}>
        {/* Hotel brand + location — flex:1 + minWidth:0 makes this side
            the one that yields (truncating via ellipsis); the icon is
            pinned at 36px and the cart button (below) never shrinks. */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: THEME.gold, flexShrink: 0,
            display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontSize: 18,
          }}>
            🏨
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{
              fontSize: 14, fontWeight: 700, color: '#fff', lineHeight: 1.2,
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}>
              {CONFIG.HOTEL_NAME}
            </div>
            <div style={{
              fontSize: 11, color: THEME.gold, letterSpacing: '.4px',
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}>
              📍 {tableRef}
            </div>
          </div>
        </div>

        {/* Cart button */}
        <button
          onClick={() => totalQty > 0 && setSheetOpen(true)}
          style={{
            background: THEME.gold, color: THEME.navyDeep,
            border: 'none', borderRadius: 20,
            padding: '8px 16px',
            fontSize: 13, fontWeight: 700,
            cursor: totalQty > 0 ? 'pointer' : 'default',
            opacity: totalQty > 0 ? 1 : 0.55,
            display: 'flex', alignItems: 'center', gap: 6,
            flexShrink: 0, whiteSpace: 'nowrap',
          }}
        >
          🛒 Cart{totalQty > 0 ? ` (${totalQty})` : ''}
        </button>
      </div>

      {/* Gold accent line beneath the header */}
      <div style={{ height: 3, background: THEME.gold }} />

      {/* Shown when the live menu couldn't be loaded — guests still see
          the demo menu below, but staff should know it isn't live data */}
      {error && (
        <div style={{
          background: '#fef3c7', color: '#92400e',
          fontSize: 12, padding: '8px 16px', textAlign: 'center',
        }}>
          Showing a sample menu — live menu is temporarily unavailable.
        </div>
      )}

      {/* ── Search bar ── */}
      <div style={{
        padding: '12px 16px',
        background: '#fff',
        borderBottom: `1px solid ${THEME.divider}`,
      }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          background: THEME.cream, borderRadius: 30,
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
        scrollbarWidth: 'none', borderBottom: `1px solid ${THEME.divider}`,
      }}>
        {/* All items pill */}
        <button
          onClick={() => setActiveTab(null)}
          style={{
            flex: '0 0 auto', padding: '8px 16px',
            borderRadius: 30, fontSize: 13, fontWeight: 600,
            border: 'none', cursor: 'pointer',
            background: activeTab === null ? THEME.gold : THEME.cream,
            color:      activeTab === null ? THEME.navyDeep : '#374151',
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
                background: isActive ? THEME.gold : THEME.cream,
                color:      isActive ? THEME.navyDeep : '#374151',
                display: 'flex', alignItems: 'center', gap: 6,
                whiteSpace: 'nowrap',
              }}
            >
              {cat.emoji} {cat.name}
              <span style={{
                background: isActive ? 'rgba(10,32,64,.15)' : 'rgba(0,0,0,.1)',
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
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
      }}>
        {/* flex:1 + minWidth:0 makes this side yield (truncate) first —
            the call button next to it is pinned to its full width. */}
        <span style={{
          fontSize: 13, color: THEME.muted, fontWeight: 500,
          flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        }}>
          {visibleItems.length} item{visibleItems.length !== 1 ? 's' : ''} available
        </span>
        <button
          onClick={handleRequestCall}
          disabled={callSent || callSending}
          style={{
            background: callSent ? '#d1fae5' : '#fff',
            border: '1px solid ' + (callSent ? '#6ee7b7' : THEME.divider),
            borderRadius: 20, padding: '6px 14px',
            fontSize: 12, fontWeight: 600,
            color: callSent ? '#065f46' : THEME.navy,
            cursor: callSent || callSending ? 'default' : 'pointer',
            opacity: callSending ? 0.7 : 1,
            display: 'flex', alignItems: 'center', gap: 5,
            flexShrink: 0, whiteSpace: 'nowrap',
          }}
        >
          {callSent ? '✓ Front desk notified' : callSending ? 'Notifying…' : '📞 Request a call'}
        </button>
      </div>

      {/* ── Menu items ── */}
      <div style={{ padding: '0 16px 120px' }}>
        {visibleItems.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 0', color: '#9ca3af' }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>🔍</div>
            <p style={{ fontSize: 14 }}>
              No items found. Try a different search or category.
            </p>
          </div>
        ) : isGroupedView ? (
          groupedSections.map(section => (
            <div key={section.category.id} style={{ marginBottom: 28 }}>
              <div style={sectionHeadingStyle}>
                {section.category.emoji} {section.category.name}
              </div>
              <div style={gridStyle}>
                {section.items.map(item => (
                  <MenuCard key={item.id} item={item} onAdd={handleAdd} />
                ))}
              </div>
            </div>
          ))
        ) : (
          <div style={gridStyle}>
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
            background: THEME.navy, color: '#fff',
            padding: '16px 20px', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            boxShadow: '0 -4px 20px rgba(0,0,0,.25)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              background: 'rgba(255,255,255,.15)',
              borderRadius: 8, padding: '2px 8px',
              fontSize: 13, fontWeight: 700,
            }}>
              {totalQty}
            </div>
            <span style={{ fontSize: 14, fontWeight: 600 }}>View your order</span>
          </div>
          <span style={{ fontSize: 15, fontWeight: 700, color: THEME.gold }}>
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
            background: 'rgba(10,32,64,.55)',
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
              background: THEME.divider, margin: '0 auto 20px',
            }} />

            {!orderId ? (
              <>
                {/* Sheet heading */}
                <div style={{
                  display: 'flex', justifyContent: 'space-between',
                  alignItems: 'center', marginBottom: 20,
                }}>
                  <h2 style={{ fontSize: 18, fontWeight: 700, color: THEME.navy }}>Your order</h2>
                  <span style={{ fontSize: 12, color: '#9ca3af' }}>{tableRef}</span>
                </div>

                {/* Cart line items */}
                {cart.map(item => (
                  <div key={item.id} style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    padding: '12px 0',
                    borderBottom: `1px solid ${THEME.cream}`,
                  }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 600 }}>
                        {item.name}
                      </div>
                      <div style={{ fontSize: 13, color: THEME.muted, marginTop: 2 }}>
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
                  borderTop: `2px solid ${THEME.cream}`,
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
                      border: `1.5px solid ${THEME.divider}`,
                      borderRadius: 12, fontSize: 14, outline: 'none',
                    }}
                  />
                </div>

                {/* Request a call card */}
                <div style={{
                  background: THEME.cream,
                  border: `1px solid ${THEME.divider}`,
                  borderRadius: 12, padding: '12px 14px',
                  marginBottom: 16,
                  display: 'flex', alignItems: 'center', gap: 12,
                }}>
                  <span style={{ fontSize: 22 }}>📞</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: THEME.navy }}>
                      Need to speak to someone?
                    </div>
                    <div style={{ fontSize: 12, color: THEME.muted, marginTop: 1 }}>
                      We'll call your room shortly.
                    </div>
                  </div>
                  <button
                    onClick={handleRequestCall}
                    disabled={callSent || callSending}
                    style={{
                      background: callSent ? '#d1fae5' : THEME.navy,
                      color: callSent ? '#065f46' : '#fff',
                      border: 'none', borderRadius: 8,
                      padding: '6px 12px',
                      fontSize: 12, fontWeight: 600,
                      cursor: callSent || callSending ? 'default' : 'pointer',
                      opacity: callSending ? 0.7 : 1,
                      flexShrink: 0,
                    }}
                  >
                    {callSent ? '✓ Notified' : callSending ? 'Notifying…' : 'Call me'}
                  </button>
                </div>

                {/* Place order button */}
                <button
                  onClick={handlePlaceOrder}
                  disabled={placing}
                  style={{
                    width: '100%', padding: 16,
                    background: THEME.navy, color: '#fff',
                    border: 'none', borderRadius: 16,
                    fontSize: 16, fontWeight: 700,
                    cursor: placing ? 'default' : 'pointer',
                    opacity: placing ? 0.7 : 1,
                    boxShadow: '0 4px 14px rgba(15,44,86,.35)',
                  }}
                >
                  {placing
                    ? 'Placing order…'
                    : <>Place order · <span style={{ color: THEME.gold }}>{formatPrice(totalPrice)}</span></>
                  }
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
                <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8, color: THEME.navy }}>
                  Order received!
                </h2>
                <p style={{ fontSize: 14, color: THEME.muted, lineHeight: 1.6 }}>
                  Your food is being prepared. We'll bring it to {tableRef} shortly.
                </p>
                <p style={{ fontSize: 13, color: '#9ca3af', marginTop: 8 }}>
                  Order #{orderId} · Est. {CONFIG.PREP_TIME}
                </p>
                <button
                  onClick={() => { setSheetOpen(false); setOrderId(null) }}
                  style={{
                    marginTop: '1.5rem', width: '100%', padding: 14,
                    background: THEME.cream, border: 'none',
                    borderRadius: 12, fontSize: 14, fontWeight: 600,
                    cursor: 'pointer', color: THEME.navy,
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
  border: `1.5px solid ${THEME.divider}`,
  background: '#fff', cursor: 'pointer',
  display: 'flex', alignItems: 'center',
  justifyContent: 'center',
  fontSize: 18, fontWeight: 500, color: '#374151',
}
