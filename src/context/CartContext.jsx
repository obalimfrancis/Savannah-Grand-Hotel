import { createContext, useContext, useReducer } from 'react'

// ============================================================
// CartContext.jsx
// ============================================================
// Manages the guest's shopping cart on the menu page.
// Uses useReducer instead of useState because the cart has
// multiple distinct actions (add, remove, increment, decrement,
// clear) — a reducer keeps all that logic in one predictable
// place rather than scattered across the component.
//
// Used by:
//   - Menu.jsx — addItem, removeItem, increment, decrement,
//                clearCart, totalQty, totalPrice
//
// Why context and not just local state in Menu.jsx?
// The cart bar at the bottom and the cart sheet are both
// separate parts of the menu UI that need to read the same
// cart state. Context means they both stay in sync without
// passing props between them.
// ============================================================

const CartContext = createContext(null)

// ── Reducer ──────────────────────────────────────────────────
// A reducer is a pure function: given the current state and
// an action, it returns the next state. No side effects.
// Each case handles one specific cart operation.

function cartReducer(state, action) {
  switch (action.type) {

    // ADD: if the item is already in the cart, increase its qty.
    // If it's new, append it with qty: 1.
    case 'ADD': {
      const existing = state.find(i => i.id === action.item.id)
      if (existing) {
        return state.map(i =>
          i.id === action.item.id
            ? { ...i, qty: i.qty + 1 }
            : i
        )
      }
      return [...state, { ...action.item, qty: 1 }]
    }

    // REMOVE: drop the item from the cart entirely,
    // regardless of its current quantity.
    case 'REMOVE':
      return state.filter(i => i.id !== action.id)

    // INCREMENT: increase the quantity of one item by 1.
    // Used by the + button in the cart sheet.
    case 'INCREMENT':
      return state.map(i =>
        i.id === action.id
          ? { ...i, qty: i.qty + 1 }
          : i
      )

    // DECREMENT: decrease quantity by 1.
    // If qty drops to 0, the .filter() removes the item
    // automatically — no separate REMOVE needed.
    case 'DECREMENT':
      return state
        .map(i => i.id === action.id ? { ...i, qty: i.qty - 1 } : i)
        .filter(i => i.qty > 0)

    // CLEAR: empty the entire cart.
    // Called after a successful order is placed.
    case 'CLEAR':
      return []

    // Safety fallback — always return current state for
    // any unknown action type so the cart never breaks.
    default:
      return state
  }
}

// ── Provider ─────────────────────────────────────────────────
export function CartProvider({ children }) {

  // useReducer(reducer, initialState)
  // cart     — the current array of items
  // dispatch — the function we call to trigger state changes
  const [cart, dispatch] = useReducer(cartReducer, [])

  // ── Action helpers ───────────────────────────────────────
  // These wrap dispatch so components don't need to know about
  // action types — they just call addItem(item) or clearCart()

  const addItem    = (item) => dispatch({ type: 'ADD',       item })
  const removeItem = (id)   => dispatch({ type: 'REMOVE',    id })
  const increment  = (id)   => dispatch({ type: 'INCREMENT', id })
  const decrement  = (id)   => dispatch({ type: 'DECREMENT', id })
  const clearCart  = ()     => dispatch({ type: 'CLEAR' })

  // ── Derived values ───────────────────────────────────────
  // Computed from cart on every render so they're always accurate.
  // totalQty  — shown on the sticky cart bar: "3 items"
  // totalPrice — shown on the sticky cart bar and in the sheet
  const totalQty   = cart.reduce((sum, i) => sum + i.qty, 0)
  const totalPrice = cart.reduce((sum, i) => sum + i.price * i.qty, 0)

  return (
    <CartContext.Provider value={{
      cart,
      addItem,
      removeItem,
      increment,
      decrement,
      clearCart,
      totalQty,
      totalPrice,
    }}>
      {children}
    </CartContext.Provider>
  )
}

// ── Hook ─────────────────────────────────────────────────────
// Shorthand so Menu.jsx writes:
//   const { cart, addItem, totalQty } = useCart()
// instead of:
//   const { cart, addItem, totalQty } = useContext(CartContext)
export const useCart = () => useContext(CartContext)