import { useEffect, useState } from 'react'
import { fetchMenuItems, fetchCategories } from '../lib/db'

const FALLBACK_CATEGORIES = [
  { id: 1, name: 'Breakfast', emoji: '☀️', sort_order: 1 },
  { id: 2, name: 'Mains', emoji: '🍽️', sort_order: 2 },
  { id: 3, name: 'Drinks', emoji: '🥤', sort_order: 3 },
  { id: 4, name: 'Desserts', emoji: '🍰', sort_order: 4 },
]

const FALLBACK_ITEMS = [
  { id: 101, name: 'Full English Breakfast', price: 32000, description: 'Eggs, toast, sausage, beans', available: true, category_id: 1, is_vegetarian: false, is_popular: true, is_chefs_pick: true },
  { id: 102, name: 'Pancake Stack', price: 24000, description: 'Fluffy pancakes with berry compote', available: true, category_id: 1, is_vegetarian: true, is_popular: true, is_chefs_pick: false },
  { id: 103, name: 'Chicken Burger', price: 28000, description: 'Grilled chicken, lettuce and slaw', available: true, category_id: 2, is_vegetarian: false, is_popular: true, is_chefs_pick: true },
  { id: 104, name: 'Beef Steak', price: 48000, description: 'Tender steak served with fries', available: true, category_id: 2, is_vegetarian: false, is_popular: false, is_chefs_pick: false },
  { id: 105, name: 'Vegetable Pasta', price: 26000, description: 'Creamy pasta with roasted vegetables', available: true, category_id: 2, is_vegetarian: true, is_popular: true, is_chefs_pick: false },
  { id: 106, name: 'Mango Smoothie', price: 18000, description: 'Fresh mango and yogurt blend', available: true, category_id: 3, is_vegetarian: true, is_popular: true, is_chefs_pick: false },
  { id: 107, name: 'Iced Tea', price: 12000, description: 'Freshly brewed iced tea', available: true, category_id: 3, is_vegetarian: true, is_popular: false, is_chefs_pick: false },
  { id: 108, name: 'Sparkling Water', price: 8000, description: 'Chilled sparkling mineral water', available: true, category_id: 3, is_vegetarian: true, is_popular: false, is_chefs_pick: false },
  { id: 109, name: 'Chocolate Mousse', price: 16000, description: 'Rich dark chocolate mousse', available: true, category_id: 4, is_vegetarian: true, is_popular: true, is_chefs_pick: false },
  { id: 110, name: 'Fruit Tart', price: 17000, description: 'Buttery tart with fresh fruit', available: true, category_id: 4, is_vegetarian: true, is_popular: false, is_chefs_pick: false },
]

function mapFallbackItems(cats) {
  return FALLBACK_ITEMS.map(item => ({
    ...item,
    categories: cats.find(cat => cat.id === item.category_id) || cats[0],
  }))
}

// ============================================================
// useMenuItems
// ============================================================
// Fetches both categories and menu items from Supabase in one
// parallel call. Used by:
//   - Menu.jsx    — to render the guest-facing menu
//   - Admin.jsx   — to render the items table and edit form
//
// Returns:
//   items        — array of all menu items (with category joined)
//   setItems     — exposed so Admin.jsx can optimistically update
//                  the list after insert / update / delete without
//                  needing a full re-fetch from the database
//   categories   — array of all categories (used to render tabs
//                  on the menu and the dropdown in the edit form)
//   loading      — true while the first fetch is in progress
//   error        — holds any fetch error so pages can show a message
//   refreshItems — re-fetches only items (not categories), used
//                  after a change to make sure local state matches DB
// ============================================================

export function useMenuItems() {
  const [items,      setItems]      = useState([])
  const [categories, setCategories] = useState([])
  const [loading,    setLoading]    = useState(true)
  const [error,      setError]      = useState(null)

  useEffect(() => {
    // Fetch categories and items in parallel — faster than sequential
    Promise.all([fetchCategories(), fetchMenuItems()])
      .then(([cats, items]) => {
        const nextCategories = cats?.length ? cats : FALLBACK_CATEGORIES
        const nextItems = items?.length
          ? items
          : mapFallbackItems(nextCategories)
        setCategories(nextCategories)
        setItems(nextItems)
        setError(null)
      })
      .catch(err => {
        console.error(err)
        // Still fall back to demo data so the page stays usable, but keep
        // the error so callers can tell the guest/staff this isn't live data.
        const fallbackCats = FALLBACK_CATEGORIES
        setCategories(fallbackCats)
        setItems(mapFallbackItems(fallbackCats))
        setError(err)
      })
      .finally(() => setLoading(false))
  }, []) // empty array — runs once on mount only

  // Re-fetch just the items list (categories rarely change)
  const refreshItems = () =>
    fetchMenuItems()
      .then(items => {
        setItems(items?.length ? items : mapFallbackItems(categories))
        setError(null)
      })
      .catch(err => {
        console.error(err)
        setItems(mapFallbackItems(categories))
        setError(err)
      })

  return { items, setItems, categories, loading, error, refreshItems }
}