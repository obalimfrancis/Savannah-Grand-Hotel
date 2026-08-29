import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL      = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error(
    'Missing Supabase config. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY ' +
    'in a .env.local file (see .env.example) or in your Netlify site\'s environment variables.'
  )
}

export const CONFIG = {
  HOTEL_NAME: 'Savanna Grand Hotel',
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  CURRENCY: 'UGX',
  PREP_TIME: '20–30 min',
  SITE_URL: typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173',
  LOCATIONS: [
    'Table 1',  'Table 2',  'Table 3',  'Table 4',
    'Table 5',  'Table 6',  'Table 7',  'Table 8',
    'Table 9',  'Table 10', 'Table 11', 'Table 12',
    'Pool Bar', 'Lobby Lounge',
    'Room 101', 'Room 102', 'Room 103', 'Room 104',
    'Room 201', 'Room 202', 'Room 203', 'Room 204',
    'Room 301', 'Room 302', 'Room 303', 'Room 304',
  ],
}

// Fall back to a placeholder so createClient doesn't throw and crash the whole
// app when env vars aren't set yet — real calls will just fail (and are
// already handled with fallbacks/error states throughout the app).
export const supabase = createClient(
  CONFIG.SUPABASE_URL || 'https://placeholder.supabase.co',
  CONFIG.SUPABASE_ANON_KEY || 'placeholder-anon-key'
)

export const formatPrice = (amount) =>
  CONFIG.CURRENCY + ' ' + Number(amount).toLocaleString()

export const formatTime = (iso) =>
  new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

export const minutesAgo = (iso) =>
  Math.floor((Date.now() - new Date(iso)) / 60_000)

export const isToday = (iso) => {
  const d = new Date(iso), n = new Date()
  return d.getDate() === n.getDate() &&
         d.getMonth() === n.getMonth() &&
         d.getFullYear() === n.getFullYear()
}