// ══════════════════════════════════════════════════
//  PROFILE PAGE
// ══════════════════════════════════════════════════
function switchProfileTab(tab) {
  ['info','orders','security'].forEach(t => {
    const btn = document.getElementById('ptab-' + t);
    const panel = document.getElementById('ppanel-' + t);
    if (btn) btn.classList.toggle('active', t === tab);
    if (panel) panel.classList.toggle('hidden', t !== tab);
  });
  if (tab === 'orders') renderProfileOrders();
}

async function renderProfilePage() {
  if (!currentUser || !currentProfile) return;
  // Avatar & header
  const initials = ((currentProfile.first_name||'?')[0] + (currentProfile.last_name||'?')[0]).toUpperCase();
  document.getElementById('profileInitials').textContent = initials;
  document.getElementById('profileFullName').textContent = currentProfile.first_name + ' ' + currentProfile.last_name;
  document.getElementById('profileEmailDisplay').textContent = currentUser.email;
  document.getElementById('profileEmailInput').value = currentUser.email;
  document.getElementById('profileFirstName').value = currentProfile.first_name || '';
  document.getElementById('profileLastName').value = currentProfile.last_name || '';
  // Member since
  const since = new Date(currentProfile.created_at);
  document.getElementById('profileMemberSince').textContent = 'Member since ' + since.toLocaleDateString('en-US', {month:'long', year:'numeric'});
  // Stats from orders
  const { data: orders } = await sb.from('orders').select('total,items,status').eq('user_id', currentUser.id);
  const ords = orders || [];
  const totalSpent = ords.reduce((s,o) => s + parseFloat(o.total||0), 0);
  document.getElementById('profileStatOrders').textContent = ords.length;
  document.getElementById('profileStatSpent').textContent = '$' + totalSpent.toFixed(0);
  // Favorite coffees
  const coffeeCount = {};
  ords.forEach(o => {
    (Array.isArray(o.items)?o.items:[]).forEach(i => {
      coffeeCount[i.name] = (coffeeCount[i.name] || 0) + i.qty;
    });
  });
  const topCoffees = Object.entries(coffeeCount).sort((a,b) => b[1]-a[1]).slice(0,3);
  const favEl = document.getElementById('profileFavoriteOrders');
  if (topCoffees.length > 0) {
    favEl.innerHTML = '<div class="space-y-3">' + topCoffees.map(([name, qty], i) => {
      const medals = ['🥇','🥈','🥉'];
      const widths = ['100%','70%','45%'];
      return `<div><div class="flex justify-between text-sm mb-1.5"><span class="text-cream font-medium">${medals[i]} ${name}</span><span class="text-gold font-bold">${qty}×</span></div><div class="h-1.5 rounded-full" style="background:rgba(201,168,76,0.12)"><div class="h-full rounded-full gold-gradient" style="width:${widths[i]};transition:width 0.8s ease"></div></div></div>`;
    }).join('') + '</div>';
  } else {
    favEl.innerHTML = '<div class="text-center py-6"><i class="fas fa-coffee text-3xl text-gold opacity-30 mb-3 block"></i><p class="text-cream-muted text-sm opacity-60">Place orders to see your most-ordered coffees here.</p></div>';
  }
  // Always show info tab on first load
  switchProfileTab('info');
}

async function renderProfileOrders() {
  if (!currentUser) return;
  const { data: orders } = await sb.from('orders').select('*').eq('user_id', currentUser.id).order('created_at', { ascending: false });
  const el = document.getElementById('profileOrdersList');
  const empty = document.getElementById('profileOrdersEmpty');
  if (!orders || orders.length === 0) { el.innerHTML=''; empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');
  el.innerHTML = orders.map(o => {
    const items = Array.isArray(o.items) ? o.items : [];
    return `<div class="glass rounded-2xl p-5">
      <div class="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div><span class="font-mono text-gold font-bold text-sm">#${o.id}</span><span class="ml-3 order-status status-${o.status}">${capitalize(o.status)}</span></div>
        <span class="text-cream-muted text-xs">${new Date(o.created_at).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'})}</span>
      </div>
      <div class="flex flex-wrap gap-2 mb-3">${items.map(i=>`<span class="glass-light rounded-full px-3 py-1 text-xs text-cream-muted">${i.name} <span class="text-gold">×${i.qty}</span></span>`).join('')}</div>
      <div class="divider-gold my-3"></div>
      <div class="flex items-center justify-between">
        <div class="text-xs text-cream-muted"><i class="fas fa-${o.method==='delivery'?'motorcycle':'store'} mr-1 text-gold"></i>${o.method==='delivery'?'Delivery':'Pickup'} · <i class="fas fa-${o.payment==='online'?'credit-card':'money-bill-wave'} mr-1 ml-1 text-gold"></i>${capitalize(o.payment)}</div>
        <div class="flex items-center gap-3"><div class="font-display font-bold gold-text text-lg">$${parseFloat(o.total).toFixed(2)}</div>${o.status!=='delivered'&&o.status!=='cancelled'?`<button onclick="navigateToTracking('${o.id}')" class="btn-gold px-4 py-1.5 rounded-full text-xs font-semibold"><i class="fas fa-location-arrow mr-1"></i>Track</button>`:`<button onclick="navigateToTracking('${o.id}')" class="btn-outline-gold px-4 py-1.5 rounded-full text-xs font-medium"><i class="fas fa-receipt mr-1"></i>View</button>`}</div>
      </div>
    </div>`;
  }).join('');
}

async function saveProfileInfo() {
  const first = document.getElementById('profileFirstName').value.trim();
  const last  = document.getElementById('profileLastName').value.trim();
  if (!first || !last) { showToast('Please fill both name fields.', 'error'); return; }
  showLoading('Saving profile...');
  const { error } = await sb.from('profiles').update({ first_name: first, last_name: last }).eq('id', currentUser.id);
  hideLoading();
  if (error) { showToast('Error: ' + error.message, 'error'); return; }
  currentProfile.first_name = first;
  currentProfile.last_name  = last;
  // Update UI across the app
  document.getElementById('profileFullName').textContent = first + ' ' + last;
  document.getElementById('profileInitials').textContent = (first[0] + last[0]).toUpperCase();
  document.getElementById('navUsername').textContent = first;
  document.getElementById('dropdownName').textContent  = first + ' ' + last;
  const ind = document.getElementById('profileSaveIndicator');
  ind.classList.remove('hidden');
  setTimeout(() => ind.classList.add('hidden'), 2500);
  showToast('Profile updated!', 'success');
}

async function changePassword() {
  const newPass  = document.getElementById('profileNewPass').value;
  const confPass = document.getElementById('profileConfirmPass').value;
  if (!newPass || newPass.length < 6) { showToast('Password must be at least 6 characters.', 'error'); return; }
  if (newPass !== confPass) { showToast('Passwords do not match.', 'error'); return; }
  showLoading('Updating password...');
  const { error } = await sb.auth.updateUser({ password: newPass });
  hideLoading();
  if (error) { showToast('Error: ' + error.message, 'error'); return; }
  document.getElementById('profileNewPass').value    = '';
  document.getElementById('profileConfirmPass').value = '';
  showToast('Password updated successfully!', 'success');
}
