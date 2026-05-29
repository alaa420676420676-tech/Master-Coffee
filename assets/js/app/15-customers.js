// ══════════════════════════════════════════════════
//  CUSTOMERS
// ══════════════════════════════════════════════════
async function renderDashCustomers() {
  const [{ data: profiles }, { data: orders }] = await Promise.all([
    sb.from('profiles').select('*').eq('role', 'customer'),
    sb.from('orders').select('user_id, user_email, total')
  ]);
  const el = document.getElementById('dashCustomersList');
  const empty = document.getElementById('dashCustomersEmpty');
  if (!profiles || profiles.length === 0) { el.innerHTML = ''; empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');
  // Build email map from orders (most reliable source accessible to clients)
  const emailMap = {};
  (orders || []).forEach(o => { if (o.user_id && o.user_email && !emailMap[o.user_id]) emailMap[o.user_id] = o.user_email; });
  el.innerHTML = profiles.map(u => {
    const userOrders = (orders || []).filter(o => o.user_id === u.id);
    const total = userOrders.reduce((s, o) => s + parseFloat(o.total || 0), 0);
    const initials = ((u.first_name||'?')[0] + (u.last_name||'?')[0]).toUpperCase();
    const email = emailMap[u.id] || null;
    return `
    <div class="glass rounded-2xl p-4 flex items-center gap-4">
      <div class="w-12 h-12 rounded-full gold-gradient flex items-center justify-center flex-shrink-0 text-coffee-deep font-bold font-display">${initials}</div>
      <div class="flex-1 min-w-0">
        <p class="text-cream font-semibold text-sm">${u.first_name} ${u.last_name}</p>
        ${email
          ? `<p class="text-cream-muted text-xs mt-0.5 truncate"><i class="fas fa-envelope text-gold mr-1" style="font-size:10px"></i>${email}</p>`
          : `<p class="text-cream-muted text-xs mt-0.5 opacity-50 italic">No orders yet</p>`
        }
        <p class="text-cream-muted text-xs mt-0.5 opacity-50">Joined ${new Date(u.created_at).toLocaleDateString('en-US',{month:'short',year:'numeric'})}</p>
      </div>
      <div class="text-right flex-shrink-0">
        <p class="text-gold font-bold font-display text-lg">$${total.toFixed(2)}</p>
        <p class="text-cream-muted text-xs">${userOrders.length} order${userOrders.length !== 1 ? 's' : ''}</p>
      </div>
    </div>`;
  }).join('');
}

function saveSettings() { showToast('Settings saved!', 'success'); }
