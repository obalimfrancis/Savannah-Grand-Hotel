import { supabase } from './supabase'

// ── Categories ───────────────────────────────────────────────
export const fetchCategories = async () => {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('sort_order')
  if (error) throw error
  return data
}

// ── Menu items ───────────────────────────────────────────────
export const fetchMenuItems = async () => {
  const { data, error } = await supabase
    .from('menu_items')
    .select('*, categories(name, emoji, sort_order)')
    .order('id')
  if (error) throw error
  return data
}

export const insertMenuItem = async (fields) => {
  const { data, error } = await supabase
    .from('menu_items')
    .insert(fields)
    .select()
    .single()
  if (error) throw error
  return data
}

export const seedMenuItems = async (items) => {
  const { data, error } = await supabase
    .from('menu_items')
    .insert(items)
    .select()
  if (error) throw error
  return data
}

export const updateMenuItem = async (id, fields) => {
  const { data, error } = await supabase
    .from('menu_items')
    .update(fields)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export const deleteMenuItem = async (id) => {
  const { error } = await supabase.from('menu_items').delete().eq('id', id)
  if (error) throw error
}

// ── Orders ───────────────────────────────────────────────────
export const fetchOrders = async () => {
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(id, item_name, item_price, quantity)')
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) throw error
  return data
}

export const insertOrder = async (tableRef, items, notes) => {
  const total = items.reduce((s, i) => s + i.price * (i.qty || 1), 0)
  const { data: order, error: oErr } = await supabase
    .from('orders')
    .insert({ table_ref: tableRef, total, notes: notes || null })
    .select()
    .single()
  if (oErr) throw oErr

  const lines = items.map(i => ({
    order_id:     order.id,
    menu_item_id: i.id,
    item_name:    i.name,
    item_price:   i.price,
    quantity:     i.qty || 1,
  }))
  const { error: lErr } = await supabase.from('order_items').insert(lines)
  if (lErr) throw lErr
  return order
}

export const updateOrderStatus = async (id, status) => {
  const { data, error } = await supabase
    .from('orders')
    .update({ status })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

// ── Realtime ─────────────────────────────────────────────────
export const subscribeToOrders = (callback) =>
  supabase
    .channel('orders-realtime')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, callback)
    .subscribe()

// ── Call requests ────────────────────────────────────────────
export const insertCallRequest = async (tableRef) => {
  const { data, error } = await supabase
    .from('call_requests')
    .insert({ table_ref: tableRef })
    .select()
    .single()
  if (error) throw error
  return data
}

export const fetchPendingCallRequests = async () => {
  const { data, error } = await supabase
    .from('call_requests')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export const acknowledgeCallRequest = async (id) => {
  const { data, error } = await supabase
    .from('call_requests')
    .update({ status: 'acknowledged' })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export const subscribeToCallRequests = (callback) =>
  supabase
    .channel('call-requests-realtime')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'call_requests' }, callback)
    .subscribe()