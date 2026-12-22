export const GOOGLE_MAPS_API_KEY =
  process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || 'AIzaSyBGIm2P5Vav9zkOABLCe5QIEjkhyoFpD7g';

const LAN_API = 'http://192.168.29.158:4000/api/v1';
const LAN_BASE = 'http://192.168.29.158:4000';
const LAN_WEB = 'http://192.168.29.158:3000';

function pickLanSafeUrl(envUrl, fallback) {
  if (!envUrl || /localhost|127\.0\.0\.1|10\.0\.2\.2/i.test(envUrl)) {
    return fallback;
  }
  return envUrl.replace(/\/+$/, '');
}

export const DEFAULT_API_URL = pickLanSafeUrl(process.env.EXPO_PUBLIC_API_URL, LAN_API);
export const DEFAULT_BASE_URL = pickLanSafeUrl(process.env.EXPO_PUBLIC_BASE_URL, LAN_BASE);
export const DEFAULT_WEB_URL = pickLanSafeUrl(process.env.EXPO_PUBLIC_WEB_URL, LAN_WEB);

export const STORAGE_KEYS = {
  AUTH_SESSION: 'naracoo_fleet_auth_session',
  API_URL_OVERRIDE: 'naracoo_fleet_api_url_override',
  OFFLINE_QUEUE: 'naracoo_fleet_offline_queue',
};

export const TRIP_STATUS = {
  SCHEDULED: 'SCHEDULED',
  IN_TRANSIT: 'IN_TRANSIT',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
};

export function getTripStatusMeta(status) {
  const s = String(status || '').toUpperCase();
  switch (s) {
    case 'IN_TRANSIT':
      return { key: 'IN_TRANSIT', label: 'In Transit', bg: '#DCFCE7', text: '#15803D', dot: '#16A34A' };
    case 'SCHEDULED':
      return { key: 'SCHEDULED', label: 'Booked', bg: '#FEF3C7', text: '#B45309', dot: '#D97706' };
    case 'COMPLETED':
      return { key: 'COMPLETED', label: 'Completed', bg: '#EDE9FE', text: '#6D28D9', dot: '#7C3AED' };
    case 'CANCELLED':
      return { key: 'CANCELLED', label: 'Cancelled', bg: '#FEE2E2', text: '#B91C1C', dot: '#DC2626' };
    default:
      return { key: s || 'UNKNOWN', label: s || 'Pending', bg: '#F1F5F9', text: '#475569', dot: '#64748B' };
  }
}

export function formatShortDate(input) {
  if (!input) return 'N/A';
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return String(input);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d.getDate()} ${months[d.getMonth()]}, ${d.getFullYear()}`;
}

export function formatDateTime(input) {
  if (!input) return 'N/A';
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return String(input);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let hours = d.getHours();
  const mins = d.getMinutes().toString().padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${d.getDate()} ${months[d.getMonth()]}, ${d.getFullYear()} ${hours}:${mins} ${ampm}`;
}
