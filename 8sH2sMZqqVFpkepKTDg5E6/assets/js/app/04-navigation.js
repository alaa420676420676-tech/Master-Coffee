// ══════════════════════════════════════════════════
//  NAVIGATION
// ══════════════════════════════════════════════════
function navigate(page) {
  const protectedPages = ['orders', 'confirmation'];
  if (protectedPages.includes(page) && !currentUser) {
    showToast('Please sign in to continue.', 'info');
    navigate('login'); return;
  }
  if (page === 'dashboard' && !hasAdminAccess()) {
    showToast('Admin access required.', 'error'); return;
  }

  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const target = document.getElementById('page-' + page);
  if (target) { target.classList.add('active'); currentPage = page; window.scrollTo({ top: 0, behavior: 'smooth' }); }

  document.querySelectorAll('[id^="nav-"]').forEach(b => b.classList.remove('active'));
  const nb = document.getElementById('nav-' + page);
  if (nb) nb.classList.add('active');

  if (page === 'home') renderFeaturedCoffees();
  if (page === 'menu') { currentSearchQuery = ''; const inp = document.getElementById('menuSearchInput'); if(inp) inp.value=''; const cb = document.getElementById('searchClearBtn'); if(cb) cb.classList.add('hidden'); renderMenuGrid(); renderCategoryFilters(); }
  if (page === 'cart') renderCart();
  if (page === 'checkout') { currentPromoCode = null; promoDiscount = 0; initCheckout(); const gb=document.getElementById('checkoutGuestBanner'); if(gb){if(!currentUser)gb.classList.remove('hidden');else gb.classList.add('hidden');} }
  if (page === 'orders') renderMyOrders();
  if (page === 'profile') renderProfilePage();
  if (page === 'tracking') renderTrackingPage(currentTrackingOrderId);
  if (page === 'dashboard') { renderDashboard(); switchDashTab('overview'); }
  if (page === 'login')  { openAuthModal('login');  return; }
  if (page === 'signup') { openAuthModal('signup'); return; }
  if (page === 'forgot') { openAuthModal('forgot'); return; }
  if (page === 'verify') { openAuthModal('verify'); return; }
  if (currentUser) updateActiveOrdersBadge();
  if (page !== 'tracking' && trackingInterval) { clearInterval(trackingInterval); trackingInterval = null; }
  // Unsubscribe real-time when leaving dashboard
  if (page !== 'dashboard' && dashRealtimeChannel) {
    sb.removeChannel(dashRealtimeChannel);
    dashRealtimeChannel = null;
    setLiveBadgeVisible(false);
  }
  closeUserMenu();
}
