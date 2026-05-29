// ══════════════════════════════════════════════════
//  TRACKING
// ══════════════════════════════════════════════════
const TRACK_STEPS = [
  { key:'pending',   label:'Pending',   icon:'fa-clock',        desc:'Order received' },
  { key:'confirmed', label:'Confirmed', icon:'fa-check-circle', desc:'Confirmed by cafe' },
  { key:'preparing', label:'Preparing', icon:'fa-mug-hot',      desc:'Being crafted' },
  { key:'ready',     label:'Ready',     icon:'fa-bell',         desc:'Ready for you' },
  { key:'delivered', label:'Delivered', icon:'fa-heart',        desc:'Enjoy!' }
];
const STATUS_DUR_DELIVERY = { pending:5, confirmed:5, preparing:15, ready:15, delivered:0 };
const STATUS_DUR_PICKUP   = { pending:2, confirmed:3, preparing:7,  ready:3,  delivered:0 };

function getStatusIndex(status) { return TRACK_STEPS.findIndex(s => s.key === status); }
function getTotalMinutes(method) { const d = method==='delivery'?STATUS_DUR_DELIVERY:STATUS_DUR_PICKUP; return Object.values(d).reduce((a,b)=>a+b,0); }
function getElapsedForStatus(order) {
  const d = order.method==='delivery'?STATUS_DUR_DELIVERY:STATUS_DUR_PICKUP;
  const si = getStatusIndex(order.status);
  let t=0; for(let i=0;i<si;i++) t+=d[TRACK_STEPS[i].key]||0;
  return t;
}
function getEstimatedRemaining(order) {
  if (order.status==='delivered'||order.status==='cancelled') return 0;
  const d = order.method==='delivery'?STATUS_DUR_DELIVERY:STATUS_DUR_PICKUP;
  const si = getStatusIndex(order.status);
  let remaining=0; for(let i=si;i<TRACK_STEPS.length;i++) remaining+=d[TRACK_STEPS[i].key]||0;
  const elapsed = Math.floor((Date.now()-new Date(order.created_at).getTime())/60000);
  const inCurrent = Math.max(0, elapsed - getElapsedForStatus(order));
  return Math.max(0, remaining - Math.min(inCurrent, d[order.status]||0));
}

function navigateToTracking(orderId) { currentTrackingOrderId = orderId; navigate('tracking'); }

async function renderTrackingPage(orderId) {
  if (!orderId) { navigate('orders'); return; }
  const { data: order } = await sb.from('orders').select('*').eq('id', orderId).single();
  if (!order) { navigate('orders'); return; }
  const items = Array.isArray(order.items) ? order.items : [];

  document.getElementById('trackOrderId').textContent = '#' + order.id;
  document.getElementById('trackStatusBadge').innerHTML = `<span class="order-status status-${order.status} text-sm px-4 py-2">${capitalize(order.status)}</span>`;

  renderTrackingTimeline(order);
  renderTrackingEta(order);

  document.getElementById('trackOrderItems').innerHTML = items.map(i=>`
    <div class="flex items-center gap-3">
      <img src="${i.image||''}" alt="${i.name}" class="w-12 h-12 rounded-xl object-cover flex-shrink-0"/>
      <div class="flex-1 min-w-0"><p class="text-cream font-medium text-sm">${i.name}</p><p class="text-cream-muted text-xs">${i.size} × ${i.qty}</p></div>
      <p class="text-gold font-bold text-sm">$${(i.price*i.qty).toFixed(2)}</p>
    </div>`).join('');

  const meta = [
    {icon:order.method==='delivery'?'fa-motorcycle':'fa-store', label:'Method', val:order.method==='delivery'?'Home Delivery':'In-Store Pickup'},
    {icon:order.payment==='online'?'fa-credit-card':'fa-money-bill-wave', label:'Payment', val:capitalize(order.payment)},
    {icon:'fa-calendar', label:'Ordered', val:new Date(order.created_at).toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'})},
    {icon:'fa-tag', label:'Delivery Fee', val:parseFloat(order.delivery_fee)===0?'Free':'$'+parseFloat(order.delivery_fee).toFixed(2)}
  ];
  document.getElementById('trackOrderMeta').innerHTML = meta.map(m=>`<div class="glass-light rounded-xl p-3"><p class="text-xs text-cream-muted mb-1"><i class="fas ${m.icon} mr-1 text-gold"></i>${m.label}</p><p class="text-cream text-sm font-semibold">${m.val}</p></div>`).join('');
  document.getElementById('trackOrderTotal').textContent = '$' + parseFloat(order.total).toFixed(2);

  if (trackingInterval) clearInterval(trackingInterval);
  if (order.status !== 'delivered' && order.status !== 'cancelled') {
    trackingInterval = setInterval(async () => {
      const { data: fresh } = await sb.from('orders').select('*').eq('id', orderId).single();
      if (!fresh) return;
      renderTrackingTimeline(fresh);
      renderTrackingEta(fresh);
      document.getElementById('trackStatusBadge').innerHTML = `<span class="order-status status-${fresh.status} text-sm px-4 py-2">${capitalize(fresh.status)}</span>`;
      if (fresh.status==='delivered'||fresh.status==='cancelled') { clearInterval(trackingInterval); trackingInterval=null; }
    }, 5000);
  }
}

function renderTrackingTimeline(order) {
  const si = getStatusIndex(order.status);
  const des = document.getElementById('trackTimelineDesktop');
  const mob = document.getElementById('trackTimelineMobile');
  des.innerHTML = TRACK_STEPS.map((step,i) => {
    const isDone = i < si || order.status==='delivered';
    const isCur  = i === si && order.status!=='delivered';
    const sc = isDone?'done':(isCur?'current':'waiting');
    const lc = isDone?'text-gold':(isCur?'text-cream':'text-cream-muted opacity-50');
    return `<div class="track-step ${isDone?'completed':(isCur?'active':'')}">
      <div class="track-icon ${sc}">${isDone?'<i class="fas fa-check text-sm"></i>':`<i class="fas ${step.icon} text-sm"></i>`}</div>
      <p class="track-label ${lc}">${step.label}</p><p class="track-time text-cream-muted opacity-60">${step.desc}</p>
    </div>`;
  }).join('');
  mob.innerHTML = TRACK_STEPS.map((step,i) => {
    const isDone = i < si || order.status==='delivered';
    const isCur  = i === si && order.status!=='delivered';
    const sc = isDone?'done':(isCur?'current':'waiting');
    const lc = isDone?'text-gold':(isCur?'text-cream':'text-cream-muted opacity-40');
    const isLast = i===TRACK_STEPS.length-1;
    return `<div class="flex gap-4">
      <div class="flex flex-col items-center"><div class="track-icon ${sc} flex-shrink-0">${isDone?'<i class="fas fa-check text-sm"></i>':`<i class="fas ${step.icon} text-sm"></i>`}</div>${!isLast?`<div class="vtrack-line ${isDone||isCur?'bg-gold':'bg-gold opacity-15'} opacity-40"></div>`:''}</div>
      <div class="pb-6 pt-1"><p class="text-sm font-semibold ${lc}">${step.label}</p><p class="text-xs text-cream-muted opacity-60">${step.desc}</p>${isCur?'<span class="text-xs text-gold mt-1 inline-block">← Current Status</span>':''}</div>
    </div>`;
  }).join('');
}

function renderTrackingEta(order) {
  const ring = document.getElementById('countdownRing');
  const minsEl = document.getElementById('countdownMins');
  const labelEl = document.getElementById('trackEtaLabel');
  const descEl = document.getElementById('trackEtaDesc');
  if (order.status==='delivered') { minsEl.textContent='✓'; labelEl.textContent='Order Delivered!'; descEl.textContent='We hope you enjoyed your coffee.'; if(ring) ring.style.strokeDashoffset='0'; return; }
  if (order.status==='cancelled') { minsEl.textContent='✕'; labelEl.textContent='Order Cancelled'; descEl.textContent='This order was cancelled.'; return; }
  if (order.status==='ready') { minsEl.textContent='0'; labelEl.textContent=order.method==='delivery'?'Out for Delivery!':'Ready for Pickup!'; descEl.textContent=order.method==='delivery'?'Your order is on its way.':'Please come collect your order.'; if(ring) ring.style.strokeDashoffset='213.6'; return; }
  const remaining = getEstimatedRemaining(order);
  const totalMins = getTotalMinutes(order.method);
  const elapsed = totalMins - remaining;
  const offset = 213.6 * (1 - Math.min(elapsed, totalMins) / totalMins);
  minsEl.textContent = remaining <= 0 ? '<1' : remaining;
  labelEl.textContent = 'Estimated Time Remaining';
  descEl.textContent = `Approx. ${remaining<=0?'less than 1':remaining} min until ${order.method==='delivery'?'delivery':'ready for pickup'}.`;
  if (ring) ring.style.strokeDashoffset = String(offset);
}
