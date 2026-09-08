import { Fragment, useState } from 'react'
import { useMenuItems } from '../hooks/useMenuItems'
import { insertMenuItem, updateMenuItem, deleteMenuItem, seedMenuItems } from '../lib/db'
import { CONFIG, formatPrice } from '../lib/supabase'
import { THEME } from '../lib/theme'
import { Topbar, RequireAuth, Spinner, Toggle, StatCard, Toast, ItemTags } from '../components/UI'

// ── Reusable form for both adding and editing items ──────────
function ItemForm({ item, categories, onSave, onCancel, onDelete }) {
  const [name,    setName]    = useState(item?.name           || '')
  const [price,   setPrice]   = useState(item?.price          || '')
  const [desc,    setDesc]    = useState(item?.description    || '')
  const [catId,   setCatId]   = useState(item?.category_id   || categories[0]?.id || '')
  const [veg,     setVeg]     = useState(item?.is_vegetarian  || false)
  const [popular, setPopular] = useState(item?.is_popular     || false)
  const [chef,    setChef]    = useState(item?.is_chefs_pick  || false)
  const [saving,  setSaving]  = useState(false)

  async function handleSave() {
    if (!name || !price) return
    setSaving(true)
    try {
      await onSave({
        name,
        price:         parseInt(price),
        category_id:   parseInt(catId),
        description:   desc || null,
        is_vegetarian: veg,
        is_popular:    popular,
        is_chefs_pick: chef,
      })
    } finally {
      // Always clears the button back from "Saving…", even if onSave
      // threw (e.g. the request failed) — the caller is responsible
      // for surfacing the error itself.
      setSaving(false)
    }
  }

  return (
    <div>
      {/* Two-column form grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>

        {/* Name */}
        <div style={{ marginBottom: 12 }}>
          <label style={labelStyle}>Name *</label>
          <input
            value={name} onChange={e => setName(e.target.value)}
            placeholder="E.g. Nile perch fillet"
            style={inputStyle}
          />
        </div>

        {/* Category */}
        <div style={{ marginBottom: 12 }}>
          <label style={labelStyle}>Category *</label>
          <select
            value={catId} onChange={e => setCatId(e.target.value)}
            style={inputStyle}
          >
            {categories.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        {/* Price */}
        <div style={{ marginBottom: 12 }}>
          <label style={labelStyle}>Price (UGX) *</label>
          <input
            type="number"
            value={price} onChange={e => setPrice(e.target.value)}
            placeholder="48000"
            style={inputStyle}
          />
        </div>

        {/* Description */}
        <div style={{ marginBottom: 12 }}>
          <label style={labelStyle}>Description</label>
          <input
            value={desc} onChange={e => setDesc(e.target.value)}
            placeholder="Short description shown to guests"
            style={inputStyle}
          />
        </div>
      </div>

      {/* Checkboxes */}
      <div style={{ display: 'flex', gap: 24, marginBottom: 16 }}>
        <Toggle checked={veg}     onChange={setVeg}     label="Vegetarian" />
        <Toggle checked={popular} onChange={setPopular} label="Popular" />
        <Toggle checked={chef}    onChange={setChef}    label="Chef's pick" />
      </div>

      {/* Form actions */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        {onDelete && (
          <button onClick={onDelete} style={{
            padding: '7px 14px', background: '#fee2e2', color: '#991b1b',
            border: 'none', borderRadius: 8, fontSize: 13, cursor: 'pointer',
          }}>
            Delete
          </button>
        )}
        <button onClick={onCancel} style={{
          padding: '7px 14px', background: 'none',
          border: '1px solid rgba(0,0,0,.15)',
          borderRadius: 8, fontSize: 13, cursor: 'pointer',
        }}>
          Cancel
        </button>
        <button onClick={handleSave} disabled={saving} style={{
          padding: '7px 14px', background: THEME.navy, color: '#fff',
          border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 500,
          cursor: saving ? 'default' : 'pointer', opacity: saving ? 0.6 : 1,
        }}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  )
}

// ── Admin content (rendered inside RequireAuth) ──────────────
function AdminContent() {
  const { items, setItems, categories, loading } = useMenuItems()
  const [editingId, setEditingId] = useState(null) // which row is expanded for editing
  const [addingNew, setAddingNew] = useState(false)
  const [toast, setToast]         = useState(null)

  // Toggle availability on/off
  async function handleToggle(item, available) {
    try {
      const updated = await updateMenuItem(item.id, { available })
      setItems(prev => prev.map(i => i.id === item.id ? { ...i, ...updated } : i))
      setToast(`"${item.name}" marked ${available ? 'available' : 'unavailable'}`)
    } catch (error) {
      setToast(error?.message || 'Could not update availability')
    }
  }

  // Save edits to an existing item
  async function handleSaveEdit(id, fields) {
    try {
      const updated = await updateMenuItem(id, fields)
      const cat = categories.find(c => c.id === fields.category_id)
      setItems(prev => prev.map(i =>
        i.id === id ? { ...i, ...updated, categories: cat } : i
      ))
      setEditingId(null)
      setToast(`"${fields.name}" saved`)
    } catch (error) {
      setToast(error?.message || 'Could not save changes')
    }
  }

  // Add a brand new item
  async function handleSaveNew(fields) {
    try {
      const saved = await insertMenuItem({ ...fields, available: true })
      const cat = categories.find(c => c.id === fields.category_id)
      setItems(prev => [...prev, { ...saved, categories: cat }])
      setAddingNew(false)
      setToast(`"${fields.name}" added to the menu`)
    } catch (error) {
      setToast(error?.message || 'Could not add item')
    }
  }

  // Delete an item after confirmation
  async function handleDelete(item) {
    if (!window.confirm(`Delete "${item.name}"? This cannot be undone.`)) return
    try {
      await deleteMenuItem(item.id)
      setItems(prev => prev.filter(i => i.id !== item.id))
      setEditingId(null)
      setToast(`"${item.name}" deleted`)
    } catch (error) {
      setToast(error?.message || 'Could not delete item')
    }
  }

  async function handleSeedDemoItems() {
    try {
      const payload = [
        { name: 'Full English Breakfast', price: 32000, description: 'Eggs, toast, sausage, beans', available: true, category_id: 1, is_vegetarian: false, is_popular: true, is_chefs_pick: true },
        { name: 'Pancake Stack', price: 24000, description: 'Fluffy pancakes with berry compote', available: true, category_id: 1, is_vegetarian: true, is_popular: true, is_chefs_pick: false },
        { name: 'Chicken Burger', price: 28000, description: 'Grilled chicken, lettuce and slaw', available: true, category_id: 2, is_vegetarian: false, is_popular: true, is_chefs_pick: true },
        { name: 'Beef Steak', price: 48000, description: 'Tender steak served with fries', available: true, category_id: 2, is_vegetarian: false, is_popular: false, is_chefs_pick: false },
        { name: 'Vegetable Pasta', price: 26000, description: 'Creamy pasta with roasted vegetables', available: true, category_id: 2, is_vegetarian: true, is_popular: true, is_chefs_pick: false },
        { name: 'Mango Smoothie', price: 18000, description: 'Fresh mango and yogurt blend', available: true, category_id: 3, is_vegetarian: true, is_popular: true, is_chefs_pick: false },
        { name: 'Iced Tea', price: 12000, description: 'Freshly brewed iced tea', available: true, category_id: 3, is_vegetarian: true, is_popular: false, is_chefs_pick: false },
        { name: 'Sparkling Water', price: 8000, description: 'Chilled sparkling mineral water', available: true, category_id: 3, is_vegetarian: true, is_popular: false, is_chefs_pick: false },
        { name: 'Chocolate Mousse', price: 16000, description: 'Rich dark chocolate mousse', available: true, category_id: 4, is_vegetarian: true, is_popular: true, is_chefs_pick: false },
        { name: 'Fruit Tart', price: 17000, description: 'Buttery tart with fresh fruit', available: true, category_id: 4, is_vegetarian: true, is_popular: false, is_chefs_pick: false },
      ]
      const inserted = await seedMenuItems(payload)
      setItems(prev => [...prev, ...inserted])
      setToast('Demo menu items added to Supabase')
    } catch (error) {
      setToast(error?.message || 'Could not seed menu items')
    }
  }

  if (loading) return <Spinner />

  return (
    <div style={{ background: THEME.cream, minHeight: '100vh' }}>

      <Topbar
        title={`${CONFIG.HOTEL_NAME} — Admin`}
        subtitle="Menu editor"
        links={[
          { label: 'Dashboard',    href: '/dashboard' },
          { label: 'QR codes',     href: '/qrcodes' },
          { label: 'Preview menu', href: '/menu?table=Preview' },
        ]}
      />

      <div style={{ padding: '1.25rem', maxWidth: 960, margin: '0 auto' }}>

        {/* Stats row */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px,1fr))',
          gap: 12, marginBottom: '1.5rem',
        }}>
          <StatCard label="Total items"   value={items.length} />
          <StatCard label="Available"     value={items.filter(i => i.available).length}  color="#10b981" />
          <StatCard label="Unavailable"   value={items.filter(i => !i.available).length} color="#ef4444" />
          <StatCard label="Categories"    value={categories.length} />
        </div>

        {/* Table header row */}
        <div style={{
          display: 'flex', justifyContent: 'space-between',
          alignItems: 'center', marginBottom: 12,
        }}>
          <h2 style={{ fontSize: 16 }}>Menu items</h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              onClick={handleSeedDemoItems}
              style={{
                background: THEME.gold, color: THEME.navyDeep, border: 'none',
                borderRadius: 8, padding: '7px 14px',
                fontSize: 13, fontWeight: 500, cursor: 'pointer',
              }}
            >
              Seed 10 demo items
            </button>
            <button
              onClick={() => { setAddingNew(true); setEditingId(null) }}
              style={{
                background: THEME.navy, color: '#fff', border: 'none',
                borderRadius: 8, padding: '7px 14px',
                fontSize: 13, fontWeight: 500, cursor: 'pointer',
              }}
            >
              + Add item
            </button>
          </div>
        </div>

        {/* Add new item form (shown above the table) */}
        {addingNew && (
          <div style={{
            background: '#fff', border: '1px solid rgba(0,0,0,.1)',
            borderRadius: 14, padding: '1.25rem', marginBottom: '1.25rem',
          }}>
            <h3 style={{ fontSize: 15, marginBottom: '1rem' }}>New menu item</h3>
            <ItemForm
              categories={categories}
              onSave={handleSaveNew}
              onCancel={() => setAddingNew(false)}
            />
          </div>
        )}

        {/* Items table */}
        <div style={{
          background: '#fff', border: '1px solid rgba(0,0,0,.1)',
          borderRadius: 14, overflow: 'hidden',
        }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#fafafa' }}>
                {['Item', 'Category', 'Price', 'Tags', 'Available', 'Actions'].map(h => (
                  <th key={h} style={{
                    textAlign: 'left', fontSize: 11, fontWeight: 700,
                    textTransform: 'uppercase', letterSpacing: '.5px', color: '#6b6b6b',
                    padding: '10px 14px', borderBottom: '1px solid rgba(0,0,0,.08)',
                  }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map(item => (
                <Fragment key={item.id}>
                  {/* Item row */}
                  <tr
                    key={item.id}
                    style={{
                      opacity: item.available ? 1 : 0.5,
                      borderBottom: editingId === item.id
                        ? 'none'
                        : '1px solid rgba(0,0,0,.06)',
                    }}
                  >
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ fontWeight: 600 }}>{item.name}</div>
                      <div style={{ fontSize: 12, color: '#6b6b6b', marginTop: 1 }}>
                        {item.description}
                      </div>
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      {item.categories?.name || '—'}
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      {formatPrice(item.price)}
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <ItemTags item={item} />
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <Toggle
                        checked={item.available}
                        onChange={val => handleToggle(item, val)}
                      />
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <button
                        onClick={() => setEditingId(editingId === item.id ? null : item.id)}
                        style={{
                          fontSize: 12, padding: '4px 10px', borderRadius: 6,
                          border: '1px solid rgba(0,0,0,.12)',
                          background: 'none', cursor: 'pointer', color: '#3b3b3b',
                        }}
                      >
                        {editingId === item.id ? 'Close' : 'Edit'}
                      </button>
                    </td>
                  </tr>

                  {/* Inline edit form — expands below the row */}
                  {editingId === item.id && (
                    <tr key={`${item.id}-edit`}>
                      <td
                        colSpan={6}
                        style={{
                          padding: '1rem 1.25rem',
                          background: '#f9f9f7',
                          borderBottom: '1px solid rgba(0,0,0,.06)',
                        }}
                      >
                        <ItemForm
                          item={item}
                          categories={categories}
                          onSave={fields => handleSaveEdit(item.id, fields)}
                          onCancel={() => setEditingId(null)}
                          onDelete={() => handleDelete(item)}
                        />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>

      </div>

      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </div>
  )
}

// ── Default export wraps content in the auth guard ───────────
export default function Admin() {
  return (
    <RequireAuth roles={['manager']}>
      <AdminContent />
    </RequireAuth>
  )
}

// ── Shared form styles ────────────────────────────────────────
const labelStyle = {
  fontSize: 13, fontWeight: 500, color: '#6b6b6b',
  display: 'block', marginBottom: 4,
}
const inputStyle = {
  width: '100%', padding: '7px 10px',
  border: '1px solid rgba(0,0,0,.15)',
  borderRadius: 8, fontSize: 14,
}