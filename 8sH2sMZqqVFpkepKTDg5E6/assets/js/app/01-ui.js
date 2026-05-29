// ══════════════════════════════════════════════════
//  AUTH MODAL HELPERS
// ══════════════════════════════════════════════════
function openAuthModal(tab) {
  const modal = document.getElementById('authModal');
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  const fp = document.getElementById('forgotFormPanel');
  const fs = document.getElementById('forgotSuccessPanel');
  if (fp) fp.classList.remove('hidden');
  if (fs) fs.classList.add('hidden');
  switchAuthTab(tab || 'login');
}
function closeAuthModal(e) {
  if (!e || e.target === document.getElementById('authModal')) {
    document.getElementById('authModal').classList.add('hidden');
    document.body.style.overflow = '';
  }
}
function switchAuthTab(tab) {
  const row = document.getElementById('authTabRow');
  if (row) row.style.display = 'flex';
  ['login','signup'].forEach(t => {
    const btn = document.getElementById('authTab-'+t);
    const panel = document.getElementById('authPanel-'+t);
    if (btn) btn.classList.toggle('active', t === tab);
    if (panel) panel.classList.toggle('hidden', t !== tab);
  });
  ['forgot','verify'].forEach(t => {
    const p = document.getElementById('authPanel-'+t);
    if (p) p.classList.add('hidden');
  });
}
function switchAuthView(view) {
  const row = document.getElementById('authTabRow');
  if (row) row.style.display = (view === 'forgot' || view === 'verify') ? 'none' : 'flex';
  ['login','signup','forgot','verify'].forEach(t => {
    const p = document.getElementById('authPanel-'+t);
    if (p) p.classList.toggle('hidden', t !== view);
  });
}

// ══════════════════════════════════════════════════
//  ACTIVE ORDERS BADGE
// ══════════════════════════════════════════════════
async function updateActiveOrdersBadge() {
  const ordersBtn = document.getElementById('navOrdersBtn');
  const trackDot  = document.getElementById('navTrackBtn');
  const badge     = document.getElementById('activeOrdersBadge');
  if (!currentUser) {
    if (ordersBtn) ordersBtn.classList.add('hidden');
    if (trackDot)  trackDot.style.display = 'none';
    return;
  }
  if (ordersBtn) ordersBtn.classList.remove('hidden');
  const { data } = await sb.from('orders').select('id,status').eq('user_id', currentUser.id);
  const active = (data||[]).filter(o => !['delivered','cancelled'].includes(o.status));
  if (badge && trackDot) {
    if (active.length > 0) {
      badge.textContent = active.length;
      trackDot.style.display = 'flex';
    } else {
      trackDot.style.display = 'none';
    }
  }
}

// ══════════════════════════════════════════════════
//  LOADING HELPERS
// ══════════════════════════════════════════════════
function showLoading(text = 'Loading...') {
  document.getElementById('loadingText').textContent = text;
  document.getElementById('loadingOverlay').classList.remove('hidden');
}
function hideLoading() {
  document.getElementById('loadingOverlay').classList.add('hidden');
}

// ══════════════════════════════════════════════════
//  TOAST
// ══════════════════════════════════════════════════
function showToast(message, type = 'success') {
  const id = 'toast-' + Date.now();
  const colors = { success: 'border-gold text-gold', error: 'border-red-500 text-red-400', info: 'border-blue-400 text-blue-300' };
  const icons = { success: 'fa-check-circle', error: 'fa-times-circle', info: 'fa-info-circle' };
  const el = document.createElement('div');
  el.id = id;
  el.className = `toast glass rounded-xl px-5 py-4 flex items-center gap-3 border ${colors[type]} shadow-2xl max-w-sm`;
  el.innerHTML = `<i class="fas ${icons[type]} text-lg"></i><span class="text-cream text-sm font-medium">${message}</span>`;
  document.getElementById('toastContainer').appendChild(el);
  setTimeout(() => { const t = document.getElementById(id); if(t) { t.style.opacity='0'; t.style.transition='opacity 0.3s'; setTimeout(()=>{ const t2=document.getElementById(id); if(t2) t2.remove(); }, 300); } }, 3500);
}
