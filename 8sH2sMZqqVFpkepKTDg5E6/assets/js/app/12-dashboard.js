// ══════════════════════════════════════════════════
//  DASHBOARD
// ══════════════════════════════════════════════════
function setLiveBadgeVisible(visible) {
  const sidebar = document.getElementById('sidebarLiveBadge');
  const tabBadge = document.getElementById('ordersTabLiveBadge');
  if (sidebar) { if (visible) { sidebar.classList.remove('hidden'); sidebar.style.display='flex'; } else sidebar.classList.add('hidden'); }
  if (tabBadge) { if (visible) { tabBadge.classList.remove('hidden'); tabBadge.style.display='inline-flex'; } else tabBadge.classList.add('hidden'); }
}

function subscribeDashboardRealtime() {
  if (dashRealtimeChannel) return; // already subscribed
  dashRealtimeChannel = sb
    .channel('admin-orders-feed')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (payload) => {
      // Show a subtle live indicator
      showRealtimeIndicator();
      // Refresh whichever dash view is active
      if (currentDashTab === 'overview') renderDashboard();
      if (currentDashTab === 'orders')   renderDashOrders();
      // Always keep the pending badge current
      refreshPendingBadge();
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') setLiveBadgeVisible(true);
      if (status === 'CLOSED' || status === 'CHANNEL_ERROR') setLiveBadgeVisible(false);
    });
}

function showRealtimeIndicator() {
  const id = 'rt-toast-' + Date.now();
  const el = document.createElement('div');
  el.id = id;
  el.className = 'toast glass rounded-xl px-4 py-3 flex items-center gap-3 shadow-2xl max-w-xs';
  el.style.cssText = 'border:1px solid rgba(201,168,76,0.4)';
  el.innerHTML = `
    <span class="relative flex h-3 w-3 flex-shrink-0">
      <span class="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style="background:#C9A84C"></span>
      <span class="relative inline-flex rounded-full h-3 w-3" style="background:#C9A84C"></span>
    </span>
    <span class="text-cream text-xs font-medium">Orders updated in real-time</span>`;
  document.getElementById('toastContainer').appendChild(el);
  setTimeout(() => { const t = document.getElementById(id); if(t){t.style.opacity='0';t.style.transition='opacity 0.3s';setTimeout(()=>{const t2=document.getElementById(id);if(t2)t2.remove();},300);} }, 2500);
}

async function refreshPendingBadge() {
  const { data } = await sb.from('orders').select('id').eq('status', 'pending');
  const badge = document.getElementById('pendingOrdersBadge');
  if (!badge) return;
  const count = data ? data.length : 0;
  if (count > 0) { badge.textContent = count; badge.classList.remove('hidden'); }
  else badge.classList.add('hidden');
}

async function renderDashboard() {
  const [{ data: orders }, { data: products }, { data: profiles }] = await Promise.all([
    sb.from('orders').select('*').order('created_at', { ascending: false }),
    sb.from('products').select('*'),
    sb.from('profiles').select('*').eq('role', 'customer')
  ]);
  const ords = orders || [];
  const prods = products || [];
  const custs = profiles || [];
  const nonCancelledOrds = ords.filter(o => o.status !== 'cancelled');
  const revenue = nonCancelledOrds.reduce((s, o) => s + parseFloat(o.total || 0), 0);
  const pendingOrds = ords.filter(o => o.status === 'pending');
  const todayKey = new Date().toDateString();
  const todayOrders = nonCancelledOrds.filter(o => new Date(o.created_at).toDateString() === todayKey);
  const todayRevenue = todayOrders.reduce((s, o) => s + parseFloat(o.total || 0), 0);
  const itemsSold = nonCancelledOrds.reduce((sum, o) => {
    const items = Array.isArray(o.items) ? o.items : [];
    return sum + items.reduce((s, i) => s + (parseInt(i.qty, 10) || 0), 0);
  }, 0);
  const avgOrder = nonCancelledOrds.length > 0 ? revenue / nonCancelledOrds.length : 0;

  document.getElementById('statTotalOrders').textContent = ords.length;
  document.getElementById('statRevenue').textContent = '$' + revenue.toFixed(2);
  document.getElementById('statCustomers').textContent = custs.length;
  document.getElementById('statProducts').textContent = prods.filter(p => p.available).length;
  const todayOrdersEl = document.getElementById('statTodayOrders');
  const todayRevenueEl = document.getElementById('statTodayRevenue');
  const avgOrderEl = document.getElementById('statAvgOrder');
  const itemsSoldEl = document.getElementById('statItemsSold');
  if (todayOrdersEl) todayOrdersEl.textContent = todayOrders.length;
  if (todayRevenueEl) todayRevenueEl.textContent = '$' + todayRevenue.toFixed(2);
  if (avgOrderEl) avgOrderEl.textContent = '$' + avgOrder.toFixed(2);
  if (itemsSoldEl) itemsSoldEl.textContent = itemsSold;

  const badge = document.getElementById('pendingOrdersBadge');
  if (pendingOrds.length > 0) { badge.textContent = pendingOrds.length; badge.classList.remove('hidden'); } else badge.classList.add('hidden');

  const sp = document.getElementById('statPending');
  if (sp) { if (pendingOrds.length > 0) { document.getElementById('statPendingCount').textContent = pendingOrds.length; sp.classList.remove('hidden'); } else sp.classList.add('hidden'); }

  const actCard = document.getElementById('pendingActionsCard');
  const actList = document.getElementById('pendingActionsList');
  if (pendingOrds.length > 0) {
    actCard.classList.remove('hidden');
    actList.innerHTML = pendingOrds.slice(0, 4).map(o => `
      <div class="flex flex-wrap items-center justify-between gap-3 py-3" style="border-bottom:1px solid rgba(201,168,76,0.08)">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-full flex-shrink-0 flex items-center justify-center" style="background:rgba(201,168,76,0.12)"><i class="fas fa-${o.method==='delivery'?'motorcycle':'store'} text-gold text-sm"></i></div>
          <div><p class="text-cream font-semibold text-sm">${o.user_name} <span class="font-mono text-gold text-xs ml-1">#${o.id}</span></p><p class="text-cream-muted text-xs">${Array.isArray(o.items)?o.items.length:0} item(s) · $${parseFloat(o.total).toFixed(2)} · ${capitalize(o.method)}</p></div>
        </div>
        <div class="flex gap-2">
          <button onclick="quickOrderAction('${o.id}','confirmed')" class="btn-gold px-4 py-1.5 rounded-full text-xs font-bold"><i class="fas fa-check mr-1"></i>Accept</button>
          <button onclick="quickOrderAction('${o.id}','cancelled')" class="px-4 py-1.5 rounded-full text-xs font-semibold" style="border:1px solid rgba(248,113,113,0.5);color:#f87171" onmouseover="this.style.background='rgba(248,113,113,0.1)'" onmouseout="this.style.background=''"><i class="fas fa-times mr-1"></i>Cancel</button>
        </div>
      </div>`).join('');
    if (pendingOrds.length > 4) actList.innerHTML += `<p class="text-center text-xs text-gold mt-3 cursor-pointer" onclick="switchDashTab('orders')">+${pendingOrds.length-4} more pending → View All</p>`;
  } else actCard.classList.add('hidden');

  renderRecentOrders(ords.slice(0, 6));
  renderRevenueChart();
  renderCategoryChart();
  // Kick off real-time subscription for admin
  subscribeDashboardRealtime();
}

async function renderRevenueChart() {
  const loader = document.getElementById('revenueChartLoader');
  if (loader) loader.style.display = 'flex';

  // Build 7-day date range
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const { data: orders } = await sb
    .from('orders')
    .select('total, created_at, status')
    .gte('created_at', sevenDaysAgo.toISOString())
    .lte('created_at', today.toISOString())
    .not('status', 'eq', 'cancelled');

  // Build labels & data arrays for 7 days
  const labels = [];
  const revenueMap = {};
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().substring(0, 10);
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    labels.push(label);
    revenueMap[key] = 0;
  }

  let totalRev = 0;
  (orders || []).forEach(o => {
    const key = o.created_at.substring(0, 10);
    if (revenueMap[key] !== undefined) {
      const amt = parseFloat(o.total || 0);
      revenueMap[key] += amt;
      totalRev += amt;
    }
  });

  const data = Object.values(revenueMap);
  const chartTotalEl = document.getElementById('chartTotalValue');
  if (chartTotalEl) chartTotalEl.textContent = '$' + totalRev.toFixed(2);

  if (loader) loader.style.display = 'none';

  const canvas = document.getElementById('revenueChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  // Destroy existing chart instance before re-creating
  if (revenueChartInstance) { revenueChartInstance.destroy(); revenueChartInstance = null; }

  // Gold gradient fill
  const gradient = ctx.createLinearGradient(0, 0, 0, 220);
  gradient.addColorStop(0, 'rgba(201,168,76,0.55)');
  gradient.addColorStop(1, 'rgba(201,168,76,0.03)');

  revenueChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Revenue ($)',
        data,
        backgroundColor: data.map((v, i) => {
          // Highlight the highest bar
          return v === Math.max(...data) && v > 0 ? 'rgba(232,201,122,0.85)' : 'rgba(201,168,76,0.45)';
        }),
        borderColor: data.map((v, i) => v === Math.max(...data) && v > 0 ? '#E8C97A' : '#C9A84C'),
        borderWidth: 1.5,
        borderRadius: 8,
        borderSkipped: false,
        hoverBackgroundColor: 'rgba(232,201,122,0.75)',
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 800, easing: 'easeInOutQuart' },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(30,18,9,0.95)',
          titleColor: '#C9A84C',
          bodyColor: '#F5F0E8',
          borderColor: 'rgba(201,168,76,0.3)',
          borderWidth: 1,
          padding: 12,
          cornerRadius: 10,
          callbacks: {
            label: ctx => ' $' + ctx.parsed.y.toFixed(2)
          }
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(201,168,76,0.07)', drawBorder: false },
          ticks: { color: '#C4B49A', font: { size: 11, family: 'Inter' } },
          border: { color: 'transparent' }
        },
        y: {
          beginAtZero: true,
          grid: { color: 'rgba(201,168,76,0.07)', drawBorder: false },
          ticks: {
            color: '#C4B49A',
            font: { size: 11, family: 'Inter' },
            callback: v => '$' + v
          },
          border: { color: 'transparent' }
        }
      }
    }
  });
}

async function renderCategoryChart() {
  const loader = document.getElementById('categoryChartLoader');
  if (loader) loader.style.display = 'flex';

  // Build product id→category map
  const products = await getProducts();
  const idToCat = {};
  const nameToCat = {};
  products.forEach(p => {
    idToCat[p.id] = p.category;
    nameToCat[(p.name || '').toLowerCase()] = p.category;
  });

  // Fetch all non-cancelled orders with items
  const { data: orders } = await sb
    .from('orders')
    .select('items, status')
    .not('status', 'eq', 'cancelled');

  const catRevenue = {};
  (orders || []).forEach(o => {
    const items = Array.isArray(o.items) ? o.items : [];
    items.forEach(item => {
      const cat =
        idToCat[item.productId] ||
        nameToCat[(item.name || '').toLowerCase()] ||
        'Other';
      catRevenue[cat] = (catRevenue[cat] || 0) + (item.price * item.qty);
    });
  });

  if (loader) loader.style.display = 'none';

  const labels = Object.keys(catRevenue).sort((a, b) => catRevenue[b] - catRevenue[a]);
  const data   = labels.map(l => catRevenue[l]);
  const total  = data.reduce((a, b) => a + b, 0);

  // Update top-category badge
  const topEl = document.getElementById('catChartTopValue');
  if (topEl) topEl.textContent = labels.length > 0 ? labels[0] : '—';

  const COLORS = [
    'rgba(201,168,76,0.82)',
    'rgba(99,102,241,0.78)',
    'rgba(52,211,153,0.78)',
    'rgba(251,146,60,0.78)',
    'rgba(167,139,250,0.78)',
    'rgba(56,189,248,0.78)',
    'rgba(248,113,113,0.78)',
    'rgba(74,222,128,0.78)',
    'rgba(244,114,182,0.78)',
    'rgba(234,179,8,0.78)',
  ];
  const BORDERS = [
    '#C9A84C','#6366f1','#34d399','#fb923c',
    '#a78bfa','#38bdf8','#f87171','#4ade80','#f472b6','#eab308'
  ];

  const canvas = document.getElementById('categoryChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  if (categoryChartInstance) { categoryChartInstance.destroy(); categoryChartInstance = null; }

  if (labels.length === 0 || total === 0) {
    if (loader) {
      loader.innerHTML = '<p class="text-cream-muted text-xs text-center opacity-60"><i class="fas fa-coffee block text-3xl text-gold opacity-20 mb-2"></i>No sales data yet</p>';
      loader.style.display = 'flex';
    }
    return;
  }

  categoryChartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: labels.map((_, i) => COLORS[i % COLORS.length]),
        borderColor: labels.map((_, i) => BORDERS[i % BORDERS.length]),
        borderWidth: 1.5,
        hoverOffset: 14,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '62%',
      animation: { duration: 900, easing: 'easeInOutQuart' },
      layout: { padding: { right: 10 } },
      plugins: {
        legend: {
          position: 'right',
          labels: {
            color: '#C4B49A',
            font: { size: 11, family: 'Inter' },
            padding: 14,
            usePointStyle: true,
            pointStyleWidth: 8,
            generateLabels: chart => {
              const ds = chart.data.datasets[0];
              return chart.data.labels.map((label, i) => ({
                text: label + '  $' + ds.data[i].toFixed(0),
                fillStyle: ds.backgroundColor[i],
                strokeStyle: ds.borderColor[i],
                lineWidth: 1.5,
                pointStyle: 'circle',
                hidden: false,
                index: i
              }));
            }
          }
        },
        tooltip: {
          backgroundColor: 'rgba(30,18,9,0.95)',
          titleColor: '#C9A84C',
          bodyColor: '#F5F0E8',
          borderColor: 'rgba(201,168,76,0.3)',
          borderWidth: 1,
          padding: 12,
          cornerRadius: 10,
          callbacks: {
            label: ctx => {
              const pct = total > 0 ? ((ctx.parsed / total) * 100).toFixed(1) : 0;
              return '  $' + ctx.parsed.toFixed(2) + '  (' + pct + '%)';
            }
          }
        }
      }
    }
  });
}

function renderRecentOrders(orders) {
  const el = document.getElementById('recentOrdersList');
  const empty = document.getElementById('recentOrdersEmpty');
  if (!orders || orders.length === 0) { el.innerHTML = ''; empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');
  el.innerHTML = orders.map(o => `
    <div class="flex items-center gap-3 py-2.5" style="border-bottom:1px solid rgba(201,168,76,0.07)">
      <div class="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center" style="background:rgba(201,168,76,0.1)"><i class="fas fa-${o.method==='delivery'?'motorcycle':'store'} text-gold" style="font-size:11px"></i></div>
      <div class="flex-1 min-w-0"><div class="flex items-center gap-2 flex-wrap"><span class="font-mono text-gold text-xs font-bold">#${o.id}</span><span class="order-status status-${o.status}">${capitalize(o.status)}</span></div><p class="text-cream-muted text-xs mt-0.5 truncate">${o.user_name} · ${Array.isArray(o.items)?o.items.length:0} item(s)</p></div>
      <div class="text-right flex-shrink-0"><p class="text-gold font-bold text-sm">$${parseFloat(o.total).toFixed(2)}</p><p class="text-cream-muted text-xs">${new Date(o.created_at).toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'})}</p></div>
    </div>`).join('');
}

function switchDashTab(tab) {
  currentDashTab = tab;
  document.querySelectorAll('.dash-tab').forEach(t => t.classList.add('hidden'));
  document.querySelectorAll('.dash-nav-btn').forEach(b => { b.classList.remove('text-gold'); b.style.backgroundColor=''; });
  const el = document.getElementById('dash-' + tab);
  if (el) el.classList.remove('hidden');
  const nb = document.getElementById('dash-nav-' + tab);
  if (nb) { nb.classList.add('text-gold'); nb.style.backgroundColor='rgba(201,168,76,0.1)'; }
  if (tab === 'orders') renderDashOrders();
  if (tab === 'products') renderDashProducts();
  if (tab === 'customers') renderDashCustomers();
  if (tab === 'promos') renderDashPromoCodes();
  if (tab === 'overview') renderDashboard();
  // Ensure real-time is active whenever admin is in dashboard
  subscribeDashboardRealtime();
}

function getOrderActions(order) {
  const flows = {
    pending:   [{label:'Accept',       icon:'fa-check',   next:'confirmed',style:'gold'},{label:'Cancel',icon:'fa-times',next:'cancelled',style:'danger'}],
    confirmed: [{label:'Start Preparing',icon:'fa-mug-hot',next:'preparing',style:'gold'},{label:'Cancel',icon:'fa-times',next:'cancelled',style:'danger'}],
    preparing: [{label:'Mark Ready',   icon:'fa-bell',    next:'ready',    style:'gold'}],
    ready:     [{label:'Mark Delivered',icon:'fa-heart',  next:'delivered',style:'gold'}],
    delivered:[], cancelled:[]
  };
  return flows[order.status] || [];
}

function setOrderFilter(val) {
  const sel = document.getElementById('orderStatusFilter');
  if (sel) sel.value = val;
  renderDashOrders();
}

async function renderDashOrders() {
  const filter = document.getElementById('orderStatusFilter').value;
  let query = sb.from('orders').select('*').order('created_at', { ascending: false });
  if (filter) query = query.eq('status', filter);
  const { data: orders } = await query;
  const el = document.getElementById('dashOrdersList');
  const empty = document.getElementById('dashOrdersEmpty');
  if (!orders || orders.length === 0) { el.innerHTML = ''; empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');
  el.innerHTML = orders.map(o => {
    const items = Array.isArray(o.items) ? o.items : [];
    const actions = getOrderActions(o);
    const actionBtns = actions.map(a =>
      a.style === 'gold'
        ? `<button onclick="quickOrderAction('${o.id}','${a.next}')" class="btn-gold px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1"><i class="fas ${a.icon} text-xs"></i>${a.label}</button>`
        : `<button onclick="quickOrderAction('${o.id}','${a.next}')" class="px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1" style="border:1px solid rgba(248,113,113,0.45);color:#f87171" onmouseover="this.style.background='rgba(248,113,113,0.1)'" onmouseout="this.style.background=''"><i class="fas ${a.icon} text-xs"></i>${a.label}</button>`
    ).join('');
    const bStyle = o.status==='pending'?'border:1.5px solid rgba(201,168,76,0.4)':o.status==='pending_payment'?'border:1.5px solid rgba(99,102,241,0.5)':o.status==='cancelled'?'border:1px solid rgba(248,113,113,0.15)':o.status==='delivered'?'border:1px solid rgba(74,222,128,0.12)':'border:1px solid rgba(201,168,76,0.12)';
    const ppBanner = o.status==='pending_payment'?`<div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;padding:8px 14px;border-radius:12px;background:rgba(99,102,241,0.1);border:1px solid rgba(99,102,241,0.3)"><span class="indigo-pulse-dot" style="display:inline-flex;width:8px;height:8px;border-radius:50%;flex-shrink:0;background:#6366f1"></span><span style="color:#a5b4fc;font-size:12px;font-weight:600">Awaiting Payment — customer redirected to Stripe</span></div>`:'';
    return `
    <div class="glass rounded-2xl p-5" style="${bStyle}">
      ${ppBanner}
      <div class="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl flex-shrink-0 flex items-center justify-center" style="background:rgba(201,168,76,0.12)"><i class="fas fa-${o.method==='delivery'?'motorcycle':'store'} text-gold text-sm"></i></div>
          <div>
            <div class="flex items-center gap-2 flex-wrap"><span class="font-mono text-gold font-black text-sm">#${o.id}</span><span class="order-status status-${o.status}">${o.status==='pending_payment'?'Awaiting Payment':capitalize(o.status)}</span>${o.status==='pending'?'<span class="text-xs text-yellow-400 font-bold">⚡ Action needed</span>':''}</div>
            <p class="text-cream font-semibold text-sm mt-0.5">${o.user_name}</p><p class="text-cream-muted text-xs">${o.user_email}</p>
          </div>
        </div>
        <div class="text-right"><p class="gold-text font-display font-bold text-2xl">$${parseFloat(o.total).toFixed(2)}</p><p class="text-cream-muted text-xs">${new Date(o.created_at).toLocaleDateString('en-US',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</p></div>
      </div>
      <div class="flex flex-wrap gap-2 mb-3">${items.map(i=>`<span class="glass-light rounded-full px-3 py-1 text-xs text-cream-muted">${i.name} <span class="text-gold">×${i.qty}</span></span>`).join('')}</div>
      <div class="flex flex-wrap gap-2 mb-4">
        <span class="text-xs glass-light rounded-full px-3 py-1 text-cream-muted"><i class="fas fa-${o.payment==='online'?'credit-card':'money-bill-wave'} mr-1 text-gold"></i>${capitalize(o.payment)}</span>
        ${o.method==='delivery'&&o.address?`<span class="text-xs glass-light rounded-full px-3 py-1 text-cream-muted"><i class="fas fa-map-marker-alt mr-1 text-gold"></i>${o.address.street||''} ${o.address.city||''}</span>`:''}
        ${o.promo_code?`<span class="text-xs rounded-full px-3 py-1 font-mono font-semibold" style="background:rgba(74,222,128,0.1);color:#4ade80;border:1px solid rgba(74,222,128,0.2)"><i class="fas fa-tag mr-1"></i>${o.promo_code} -$${parseFloat(o.promo_discount||0).toFixed(2)}</span>`:''}
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <button onclick="viewOrderDetail('${o.id}')" class="btn-outline-gold px-4 py-2 rounded-xl text-xs"><i class="fas fa-eye mr-1"></i>Details</button>
        <div class="flex flex-wrap gap-2">${actionBtns}</div>
      </div>
    </div>`;
  }).join('');
}

async function updateOrderStatus(orderId, status) {
  const { error } = await sb.from('orders').update({ status }).eq('id', orderId);
  if (!error) { showToast(`Order #${orderId} → ${capitalize(status)}`, 'success'); renderDashboard(); }
  else showToast('Update failed: ' + error.message, 'error');
}

async function quickOrderAction(orderId, newStatus) {
  await updateOrderStatus(orderId, newStatus);
  if (currentDashTab === 'orders') renderDashOrders();
}

async function viewOrderDetail(orderId) {
  const { data: o } = await sb.from('orders').select('*').eq('id', orderId).single();
  if (!o) return;
  const items = Array.isArray(o.items) ? o.items : [];
  document.getElementById('orderDetailId').textContent = '#' + o.id;
  const addr = o.method === 'delivery'
    ? `<p class="text-cream-muted text-sm">${o.address.street||''}, ${o.address.city||''} ${o.address.zip||''}</p><p class="text-cream-muted text-sm">${o.address.phone||''}</p>`
    : `<p class="text-cream-muted text-sm">Pickup by: ${o.address.name||''}</p>`;
  document.getElementById('orderDetailContent').innerHTML = `
    <div class="space-y-4">
      <div class="flex items-center gap-2 mb-4"><span class="order-status status-${o.status} text-base px-4 py-2">${capitalize(o.status)}</span></div>
      <div class="grid grid-cols-2 gap-4">
        <div class="glass-light rounded-xl p-4"><p class="text-xs text-cream-muted mb-1">Customer</p><p class="text-cream font-semibold text-sm">${o.user_name}</p><p class="text-cream-muted text-xs">${o.user_email}</p></div>
        <div class="glass-light rounded-xl p-4"><p class="text-xs text-cream-muted mb-1">Method</p><p class="text-cream font-semibold text-sm capitalize">${o.method}</p><p class="text-cream-muted text-xs capitalize">${o.payment} payment</p></div>
      </div>
      <div class="glass-light rounded-xl p-4"><p class="text-xs text-cream-muted mb-2">Address / Pickup Info</p>${addr}</div>
      <div class="glass-light rounded-xl p-4"><p class="text-xs text-cream-muted mb-3">Items Ordered</p>${items.map(i=>`<div class="flex items-center gap-3 mb-2"><img src="${i.image||''}" alt="${i.name}" class="w-10 h-10 rounded-lg object-cover"/><div class="flex-1"><p class="text-cream text-sm">${i.name}</p><p class="text-cream-muted text-xs">${i.size} × ${i.qty}</p></div><p class="text-gold font-bold text-sm">$${(i.price*i.qty).toFixed(2)}</p></div>`).join('')}</div>
      ${o.notes?`<div class="glass-light rounded-xl p-4"><p class="text-xs text-cream-muted mb-1">Notes</p><p class="text-cream text-sm">${o.notes}</p></div>`:''}
      <div class="glass-light rounded-xl p-4 space-y-2">
        <div class="flex justify-between text-sm text-cream-muted"><span>Subtotal</span><span>$${parseFloat(o.subtotal).toFixed(2)}</span></div>
        <div class="flex justify-between text-sm text-cream-muted"><span>Delivery</span><span>${parseFloat(o.delivery_fee)===0?'Free':'$'+parseFloat(o.delivery_fee).toFixed(2)}</span></div>
        ${o.promo_code?`<div class="flex justify-between text-sm text-green-400"><span><i class="fas fa-tag mr-1"></i>${o.promo_code}</span><span>-$${parseFloat(o.promo_discount||0).toFixed(2)}</span></div>`:''}
        <div class="divider-gold my-2"></div>
        <div class="flex justify-between font-bold text-cream"><span class="font-display text-lg">Total</span><span class="gold-text font-display text-xl">$${parseFloat(o.total).toFixed(2)}</span></div>
      </div>
    </div>`;
  document.getElementById('orderDetailModal').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeOrderModal(e) {
  if (!e || e.target === document.getElementById('orderDetailModal')) {
    document.getElementById('orderDetailModal').classList.add('hidden');
    document.body.style.overflow = '';
  }
}
