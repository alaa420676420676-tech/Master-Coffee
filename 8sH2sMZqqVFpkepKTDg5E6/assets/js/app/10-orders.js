// ══════════════════════════════════════════════════
//  MY ORDERS
// ══════════════════════════════════════════════════
async function renderMyOrders() {
  if (!currentUser) return;
  const { data: orders } = await sb.from('orders').select('*').eq('user_id', currentUser.id).order('created_at', { ascending: false });
  const el = document.getElementById('myOrdersList');
  const empty = document.getElementById('myOrdersEmpty');
  if (!orders || orders.length === 0) { el.innerHTML = ''; empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');
  el.innerHTML = orders.map(o => {
    const items = Array.isArray(o.items) ? o.items : [];
    const isPP = o.status === 'pending_payment';
    const statusLabel = isPP ? 'Awaiting Payment' : capitalize(o.status);
    const ppBanner = isPP ? '<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;padding:7px 12px;border-radius:12px;background:rgba(99,102,241,0.1);border:1px solid rgba(99,102,241,0.25)"><span class="indigo-pulse-dot" style="display:inline-flex;width:7px;height:7px;border-radius:50%;background:#6366f1;flex-shrink:0"></span><span style="color:#a5b4fc;font-size:11px;font-weight:600">Awaiting online payment via Stripe</span></div>' : '';
    const cardStyle = isPP ? 'border:1.5px solid rgba(99,102,241,0.45)' : '';
    const trackBtn = (!isPP && o.status!=='delivered' && o.status!=='cancelled')
      ? `<button onclick="navigateToTracking('${o.id}')" class="btn-gold px-4 py-1.5 rounded-full text-xs font-semibold"><i class="fas fa-location-arrow mr-1"></i>Track</button>`
      : `<button onclick="navigateToTracking('${o.id}')" class="btn-outline-gold px-4 py-1.5 rounded-full text-xs font-medium"><i class="fas fa-receipt mr-1"></i>View</button>`;
    const itemsHtml = items.map(i => `<div class="flex items-center gap-3"><img src="${i.image||''}" alt="${i.name}" class="w-10 h-10 rounded-lg object-cover"/><div class="flex-1 min-w-0"><p class="text-cream text-sm font-medium">${i.name}</p><p class="text-cream-muted text-xs">${i.size} × ${i.qty}</p></div><p class="text-gold font-semibold text-sm">$${(i.price*i.qty).toFixed(2)}</p></div>`).join('');
    return `<div class="glass rounded-2xl p-5" style="${cardStyle}">${ppBanner}<div class="flex flex-wrap items-center justify-between gap-3 mb-3"><div><span class="font-mono text-gold font-bold text-sm">#${o.id}</span><span class="ml-3 order-status status-${o.status}">${statusLabel}</span></div><span class="text-cream-muted text-xs">${new Date(o.created_at).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'})}</span></div><div class="space-y-2 mb-3">${itemsHtml}</div><div class="divider-gold my-3"></div><div class="flex items-center justify-between"><div class="text-xs text-cream-muted"><i class="fas fa-${o.method==='delivery'?'motorcycle':'store'} mr-1 text-gold"></i>${o.method==='delivery'?'Home Delivery':'In-Store Pickup'} · <i class="fas fa-${o.payment==='online'?'credit-card':'money-bill-wave'} mr-1 ml-1 text-gold"></i>${capitalize(o.payment)}</div><div class="flex items-center gap-3"><div class="font-display font-bold gold-text text-lg">$${parseFloat(o.total).toFixed(2)}</div>${trackBtn}</div></div></div>`;
  }).join('');
}
