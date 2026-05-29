// ══════════════════════════════════════════════════
//  SUPABASE CLIENT
// ══════════════════════════════════════════════════
const SUPABASE_URL = 'https://vlzvpvohecbaldhvozwa.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZsenZwdm9oZWNiYWxkaHZvendhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNDI0NTEsImV4cCI6MjA5MTkxODQ1MX0._VOXsdM0cxiA1ztvDn9aVJKB8KvUeT6-uunYp3w53zg';
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ══════════════════════════════════════════════════
//  STATE
// ══════════════════════════════════════════════════
const DELIVERY_FEE = 10;
const ADMIN_EMAILS = ['admin1@gmail.com', 'alaa420676420676@gmail.com'];
function isAdminEmail(email) { return !!(email && ADMIN_EMAILS.includes(email.toLowerCase())); }
function hasAdminAccess() {
  return !!(currentUser && (isAdminEmail(currentUser.email) || (currentProfile && String(currentProfile.role || '').toLowerCase() === 'admin')));
}
let currentPage = 'home';
let cart = [];
let currentUser = null;
let currentProfile = null;
let selectedCoffeeForModal = null;
let modalSelectedSize = null;
let modalQtyVal = 1;
let checkoutOrderMethod = 'delivery';
let checkoutPayment = 'online';
let currentMenuCategory = 'All';
let currentDashTab = 'overview';
let currentTrackingOrderId = null;
let trackingInterval = null;
let currentPromoCode = null;
let promoDiscount = 0;
let pendingVerifyEmail = '';
let pendingSignupData = null;
let dashRealtimeChannel = null;
let currentSearchQuery = '';
let currentHomeCategory = 'All';
let searchDebounceTimer = null;
let revenueChartInstance = null;
let categoryChartInstance = null;
