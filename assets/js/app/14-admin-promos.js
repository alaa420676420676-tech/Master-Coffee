// ══════════════════════════════════════════════════
//  PROMO CODES ADMIN
// ══════════════════════════════════════════════════
async function renderDashPromoCodes() {
  const { data: promos } = await sb.from('promo_codes').select('*').order('created_at', { ascending: false });
  const el = document.getElementById('dashPromosList');
  const empty = document.getElementById('dashPromosEmpty');
  if (!promos || promos.length === 0) { el.innerHTML = ''; empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');
  el.innerHTML = promos.map(p => {
    const isExpired = p.expires_at && new Date(p.expires_at) < new Date();
    const isExhausted = p.usage_limit > 0 && (p.used_count || 0) >= p.usage_limit;
    const isActive = p.active && !isExpired && !isExhausted;
    const statusText = !p.active ? 'Inactive' : isExpired ? 'Expired' : isExhausted ? 'Exhausted' : 'Active';
    const statusStyle = isActive ? 'color:#4ade80;background:rgba(74,222,128,0.12);border:1px solid rgba(74,222,128,0.25)' : 'color:#f87171;background:rgba(248,113,113,0.12);border:1px solid rgba(248,113,113,0.25)';
    const discLabel = p.type === 'percentage' ? p.value + '% OFF' : '$' + parseFloat(p.value).toFixed(2) + ' OFF';
    return `<div class="glass rounded-2xl p-5">
      <div class="flex items-start justify-between gap-3 mb-3">
        <div><div class="font-mono font-black text-xl gold-text tracking-widest">${p.code}</div><p class="text-cream-muted text-xs mt-0.5">${p.description||'No description'}</p></div>
        <span class="text-xs px-2 py-1 rounded-full font-semibold flex-shrink-0" style="${statusStyle}">${statusText}</span>
      </div>
      <div class="glass-light rounded-xl px-4 py-2 mb-3 flex items-center justify-between">
        <span class="font-display text-2xl font-bold gold-text">${discLabel}</span>
        <span class="text-xs text-cream-muted">${p.type === 'percentage' ? 'Percentage' : 'Fixed Amount'}</span>
      </div>
      <div class="grid grid-cols-2 gap-2 mb-4 text-xs">
        <div class="glass-light rounded-lg px-3 py-2"><p class="text-cream-muted">Min. Order</p><p class="text-cream font-semibold">${parseFloat(p.min_order||0)>0?'$'+parseFloat(p.min_order).toFixed(2):'None'}</p></div>
        <div class="glass-light rounded-lg px-3 py-2"><p class="text-cream-muted">Uses</p><p class="text-cream font-semibold">${p.used_count||0}${p.usage_limit>0?' / '+p.usage_limit:' / ∞'}</p></div>
        <div class="glass-light rounded-lg px-3 py-2"><p class="text-cream-muted">Expiry</p><p class="text-cream font-semibold">${p.expires_at?new Date(p.expires_at).toLocaleDateString():'Never'}</p></div>
        <div class="glass-light rounded-lg px-3 py-2"><p class="text-cream-muted mb-1">Active</p>
          <label class="relative inline-flex items-center cursor-pointer">
            <input type="checkbox" class="sr-only peer" ${p.active?'checked':''} onchange="togglePromoActive('${p.id}',this.checked)"/>
            <div class="w-8 h-4 bg-coffee-medium peer-checked:bg-gold rounded-full transition-colors"></div>
            <div class="absolute left-0.5 top-0.5 w-3 h-3 bg-white rounded-full shadow peer-checked:translate-x-4 transition-transform"></div>
          </label>
        </div>
      </div>
      <div class="flex gap-2">
        <button onclick="openPromoModal('${p.id}')" class="flex-1 btn-outline-gold py-2 rounded-xl text-xs font-medium"><i class="fas fa-edit mr-1"></i>Edit</button>
        <button onclick="deletePromoCode('${p.id}')" class="py-2 px-3 rounded-xl text-xs text-red-400 border border-red-400 border-opacity-40 hover:bg-red-500 hover:bg-opacity-10 transition-colors"><i class="fas fa-trash"></i></button>
      </div>
    </div>`;
  }).join('');
}

async function togglePromoActive(promoId, active) {
  await sb.from('promo_codes').update({ active }).eq('id', promoId);
  showToast('Code ' + (active ? 'activated' : 'deactivated') + '.', 'info');
}

async function openPromoModal(promoId) {
  document.getElementById('promoEditId').value = promoId || '';
  document.getElementById('promoModalTitle').innerHTML = promoId ? 'Edit <span class="gold-text italic">Promo Code</span>' : 'New <span class="gold-text italic">Promo Code</span>';
  if (promoId) {
    const { data: p } = await sb.from('promo_codes').select('*').eq('id', promoId).single();
    if (!p) return;
    document.getElementById('promoCode').value = p.code;
    document.getElementById('promoDescription').value = p.description || '';
    document.getElementById('promoType').value = p.type;
    document.getElementById('promoValue').value = p.value;
    document.getElementById('promoMinOrder').value = p.min_order || 0;
    document.getElementById('promoUsageLimit').value = p.usage_limit || 0;
    document.getElementById('promoExpiry').value = p.expires_at ? p.expires_at.substring(0,10) : '';
    document.getElementById('promoActive').checked = p.active;
  } else {
    ['promoCode','promoDescription','promoValue','promoExpiry'].forEach(id => document.getElementById(id).value='');
    document.getElementById('promoType').value = 'percentage';
    document.getElementById('promoMinOrder').value = '0';
    document.getElementById('promoUsageLimit').value = '0';
    document.getElementById('promoActive').checked = true;
  }
  togglePromoValueLabel();
  document.getElementById('promoModal').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closePromoModal(e) {
  if (!e || e.target === document.getElementById('promoModal')) {
    document.getElementById('promoModal').classList.add('hidden');
    document.body.style.overflow = '';
  }
}

function togglePromoValueLabel() {
  const type = document.getElementById('promoType').value;
  document.getElementById('promoValueLabel').textContent = type === 'percentage' ? 'Discount (%) *' : 'Discount ($) *';
  document.getElementById('promoValuePrefix').textContent = type === 'percentage' ? '%' : '$';
}

async function savePromoCode() {
  const code = document.getElementById('promoCode').value.trim().toUpperCase();
  const description = document.getElementById('promoDescription').value.trim();
  const type = document.getElementById('promoType').value;
  const value = parseFloat(document.getElementById('promoValue').value);
  const min_order = parseFloat(document.getElementById('promoMinOrder').value) || 0;
  const usage_limit = parseInt(document.getElementById('promoUsageLimit').value) || 0;
  const expires_at = document.getElementById('promoExpiry').value || null;
  const active = document.getElementById('promoActive').checked;
  const editId = document.getElementById('promoEditId').value;
  if (!code) { showToast('Promo code is required.', 'error'); return; }
  if (isNaN(value) || value <= 0) { showToast('Enter a valid discount value.', 'error'); return; }
  if (type === 'percentage' && value > 100) { showToast('Percentage cannot exceed 100%.', 'error'); return; }
  showLoading('Saving...');
  let error;
  if (editId) {
    ({ error } = await sb.from('promo_codes').update({ code, description, type, value, min_order, usage_limit, expires_at, active }).eq('id', editId));
  } else {
    ({ error } = await sb.from('promo_codes').insert([{ id: 'promo' + Date.now(), code, description, type, value, min_order, usage_limit, expires_at, active, used_count: 0 }]));
  }
  hideLoading();
  if (error) { showToast('Error: ' + (error.message.includes('unique')? 'Code already exists.':error.message), 'error'); return; }
  closePromoModal();
  renderDashPromoCodes();
  showToast(editId ? 'Code updated!' : 'Code ' + code + ' created!', 'success');
}

async function deletePromoCode(promoId) {
  if (!confirm('Delete this promo code?')) return;
  await sb.from('promo_codes').delete().eq('id', promoId);
  renderDashPromoCodes();
  showToast('Promo code deleted.', 'info');
}
