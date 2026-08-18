import { createClient } from '@supabase/supabase-js'

export const CONFIG = {
  HOTEL_NAME: 'Savanna Grand Hotel',
  SUPABASE_URL: 'https://hzhuulmjfjtkwbbszerw.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh6aHV1bG1qZmp0a3diYnN6ZXJ3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU1MzEzNzksImV4cCI6MjEwMTEwNzM3OX0.6zbW2HO5nl1xOzIUNJ2iL2qi4Wl5n0h4_1E7x2exC8Q',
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

export const supabase = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY)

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