// ══════════════════════════════════════════════════
//  INIT
// ══════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', async function() {
  // OTP box keyboard navigation
  document.addEventListener('keyup', function(e) {
    if (!e.target.classList.contains('otp-box')) return;
    const boxes = [...document.querySelectorAll('.otp-box')];
    const idx = boxes.indexOf(e.target);
    if (e.key === 'Backspace' && !e.target.value && idx > 0) { boxes[idx-1].focus(); return; }
    if (e.target.value && idx < boxes.length-1) boxes[idx+1].focus();
    if (idx === boxes.length-1 && e.target.value) verifyOtpCode();
  });
  document.addEventListener('input', function(e) {
    if (e.target.classList.contains('otp-box')) {
      e.target.value = e.target.value.replace(/\D/g,'').slice(-1);
      const boxes = [...document.querySelectorAll('.otp-box')];
      const idx = boxes.indexOf(e.target);
      if (e.target.value && idx < boxes.length-1) boxes[idx+1].focus();
    }
  });
  // Paste handler for OTP
  document.addEventListener('paste', function(e) {
    if (!e.target.classList.contains('otp-box')) return;
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g,'').slice(0,6);
    const boxes = [...document.querySelectorAll('.otp-box')];
    [...pasted].forEach((ch,i) => { if(boxes[i]) boxes[i].value=ch; });
    const next = boxes[Math.min(pasted.length, boxes.length-1)];
    if (next) next.focus();
    if (pasted.length === 6) verifyOtpCode();
  });
  // Card input formatters removed — payment handled by Stripe Checkout

  // Close dropdown on outside click
  document.addEventListener('click', function(e) {
    const dd = document.getElementById('userDropdown');
    const nav = document.getElementById('navUserLoggedIn');
    if (!nav.contains(e.target) && !dd.contains(e.target)) dd.classList.add('hidden');
  });

  // Auth state listener
  sb.auth.onAuthStateChange(async (event, session) => {
    if (session && session.user) {
      currentUser = session.user;
      updateNavAuth();
      currentProfile = await loadProfile(session.user.id);
      if (currentProfile && currentProfile.role !== 'admin' && isAdminEmail(session.user.email)) {
        await sb.from('profiles').upsert({ id: session.user.id, role: 'admin' }, { onConflict: 'id' });
        currentProfile = await loadProfile(session.user.id);
      }
      if (!currentProfile) {
        const meta = session.user.user_metadata || {};
        const first = meta.first_name || session.user.email.split('@')[0];
        const last  = meta.last_name  || '';
        const isAdm = isAdminEmail(session.user.email);
        await sb.from('profiles').upsert({ id: session.user.id, first_name: first, last_name: last, role: isAdm ? 'admin' : 'customer' }, { onConflict: 'id' });
        currentProfile = await loadProfile(session.user.id);
      }
      updateNavAuth();
      const modal = document.getElementById('authModal');
      if (modal && !modal.classList.contains('hidden')) closeAuthModal();
    } else {
      currentUser = null;
      currentProfile = null;
      updateNavAuth();
    }
  });

  const { data: { session } } = await sb.auth.getSession();
  if (session && session.user) {
    currentUser = session.user;
    updateNavAuth();
    currentProfile = await loadProfile(session.user.id);
    if (currentProfile && currentProfile.role !== 'admin' && isAdminEmail(session.user.email)) {
      await sb.from('profiles').upsert({ id: session.user.id, role: 'admin' }, { onConflict: 'id' });
      currentProfile = await loadProfile(session.user.id);
    }
    if (!currentProfile) {
      const meta = session.user.user_metadata || {};
      const first = meta.first_name || session.user.email.split('@')[0];
      const last  = meta.last_name  || '';
      const isAdm2 = isAdminEmail(session.user.email);
      await sb.from('profiles').upsert({ id: session.user.id, first_name: first, last_name: last, role: isAdm2 ? 'admin' : 'customer' }, { onConflict: 'id' });
      currentProfile = await loadProfile(session.user.id);
    }
    updateNavAuth();
  }

  loadCart();

  // ── Handle Stripe redirect return ──
  const urlParams = new URLSearchParams(window.location.search);
  const stripeSuccess = urlParams.get('stripe_success');
  const stripeCancel  = urlParams.get('stripe_cancel');
  const returnOrderId = urlParams.get('order_id');

  if (stripeSuccess === 'true' && returnOrderId) {
    window.history.replaceState({}, document.title, window.location.pathname);
    // Wait for auth session to load before updating order
    const updateStripeOrder = async () => {
      await sb.from('orders').update({ status: 'pending' }).eq('id', returnOrderId);
      const pending = JSON.parse(localStorage.getItem('mc_pending_order') || '{}');
      localStorage.removeItem('mc_pending_order');
      currentTrackingOrderId = returnOrderId;
      document.getElementById('confOrderIdText').textContent = '#' + returnOrderId;
      document.getElementById('confMethod').textContent = (pending.method === 'delivery') ? 'Home Delivery' : 'In-Store Pickup';
      document.getElementById('confPayment').textContent = 'Online Payment (Stripe)';
      document.getElementById('confTime').textContent = (pending.method === 'delivery') ? '30–45 minutes' : '10–15 minutes';
      document.getElementById('confTotal').textContent = pending.total ? '$' + parseFloat(pending.total).toFixed(2) : '';
      navigate('confirmation');
      showToast('Payment successful! Your order is confirmed.', 'success');
    };
    updateStripeOrder();
  } else if (stripeCancel === 'true' && returnOrderId) {
    window.history.replaceState({}, document.title, window.location.pathname);
    await sb.from('orders').update({ status: 'cancelled' }).eq('id', returnOrderId);
    localStorage.removeItem('mc_pending_order');
    navigate('home');
    showToast('Payment was cancelled. Your order has not been placed.', 'info');
  } else {
    navigate('home');
  }
});
