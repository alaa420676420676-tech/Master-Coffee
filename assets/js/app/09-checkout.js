// ══════════════════════════════════════════════════
//  CHECKOUT
// ══════════════════════════════════════════════════
function initCheckout() {
  document.getElementById('checkoutItems').innerHTML = cart.map(i => `
    <div class="flex items-center gap-3">
      <img src="${i.image||''}" alt="${i.name}" class="w-10 h-10 rounded-lg object-cover"/>
      <div class="flex-1 min-w-0"><p class="text-cream text-xs font-medium truncate">${i.name}</p><p class="text-cream-muted text-xs">${i.size} × ${i.qty}</p></div>
      <p class="text-gold text-sm font-bold">$${(i.price*i.qty).toFixed(2)}</p>
    </div>`).join('');
  updateCheckoutTotals();
  if (currentProfile) {
    const n = currentProfile.first_name + ' ' + currentProfile.last_name;
    const dn = document.getElementById('deliveryName'); if(dn && !dn.value) dn.value = n;
    const pn = document.getElementById('pickupName'); if(pn && !pn.value) pn.value = n;
  }
}

function updateCheckoutTotals() {
  const sub = getCartSubtotal();
  const fee = checkoutOrderMethod === 'delivery' ? DELIVERY_FEE : 0;
  if (currentPromoCode) {
    promoDiscount = currentPromoCode.type === 'percentage'
      ? parseFloat((sub * currentPromoCode.value / 100).toFixed(2))
      : parseFloat(Math.min(currentPromoCode.value, sub).toFixed(2));
  } else { promoDiscount = 0; }
  document.getElementById('checkoutSubtotal').textContent = '$' + sub.toFixed(2);
  document.getElementById('checkoutDeliveryFee').textContent = fee === 0 ? 'Free' : '$' + fee.toFixed(2);
  const discRow = document.getElementById('checkoutDiscountRow');
  if (discRow) {
    if (promoDiscount > 0) { discRow.classList.remove('hidden'); document.getElementById('checkoutDiscount').textContent = '-$' + promoDiscount.toFixed(2); }
    else discRow.classList.add('hidden');
  }
  document.getElementById('checkoutTotal').textContent = '$' + Math.max(0, sub + fee - promoDiscount).toFixed(2);
}

function selectOrderMethod(method) {
  checkoutOrderMethod = method;
  document.getElementById('deliveryOption').classList.toggle('selected', method === 'delivery');
  document.getElementById('pickupOption').classList.toggle('selected', method === 'pickup');
  document.getElementById('addressSection').classList.toggle('hidden', method !== 'delivery');
  document.getElementById('pickupSection').classList.toggle('hidden', method !== 'pickup');
  updateCheckoutTotals();
}

function selectPayment(method) {
  checkoutPayment = method;
  document.getElementById('payOnlineOption').classList.toggle('selected', method === 'online');
  document.getElementById('payCashOption').classList.toggle('selected', method === 'cash');
  document.getElementById('cardSection').classList.toggle('hidden', method !== 'online');
  document.getElementById('cashSection').classList.toggle('hidden', method !== 'cash');
}

async function applyPromoCode() {
  const code = document.getElementById('promoCodeInput').value.trim().toUpperCase();
  const errEl = document.getElementById('promoError');
  const appEl = document.getElementById('promoApplied');
  errEl.classList.add('hidden'); appEl.classList.add('hidden');
  if (!code) { document.getElementById('promoErrorMsg').textContent = 'Please enter a promo code.'; errEl.classList.remove('hidden'); return; }
  const { data: promo } = await sb.from('promo_codes').select('*').eq('code', code).single();
  if (!promo) { document.getElementById('promoErrorMsg').textContent = 'Code not found.'; errEl.classList.remove('hidden'); return; }
  if (!promo.active) { document.getElementById('promoErrorMsg').textContent = 'This code is no longer active.'; errEl.classList.remove('hidden'); return; }
  if (promo.expires_at && new Date(promo.expires_at) < new Date()) { document.getElementById('promoErrorMsg').textContent = 'This code has expired.'; errEl.classList.remove('hidden'); return; }
  if (promo.usage_limit > 0 && (promo.used_count || 0) >= promo.usage_limit) { document.getElementById('promoErrorMsg').textContent = 'This code has reached its usage limit.'; errEl.classList.remove('hidden'); return; }
  const sub = getCartSubtotal();
  if (promo.min_order > 0 && sub < promo.min_order) { document.getElementById('promoErrorMsg').textContent = `Minimum order of $${promo.min_order.toFixed(2)} required.`; errEl.classList.remove('hidden'); return; }
  currentPromoCode = promo;
  const discount = promo.type === 'percentage' ? (sub * promo.value / 100) : promo.value;
  document.getElementById('promoAppliedCode').textContent = promo.code;
  document.getElementById('promoAppliedDesc').textContent = (promo.description || '') + ' — saving $' + Math.min(discount, sub).toFixed(2);
  appEl.classList.remove('hidden');
  document.getElementById('promoInputArea').classList.add('opacity-50', 'pointer-events-none');
  updateCheckoutTotals();
  showToast('Promo code ' + promo.code + ' applied!', 'success');
}

function removePromoCode() {
  currentPromoCode = null; promoDiscount = 0;
  document.getElementById('promoApplied').classList.add('hidden');
  document.getElementById('promoCodeInput').value = '';
  document.getElementById('promoError').classList.add('hidden');
  document.getElementById('promoInputArea').classList.remove('opacity-50', 'pointer-events-none');
  updateCheckoutTotals();
  showToast('Promo code removed.', 'info');
}

async function placeOrder() {
  if (cart.length === 0) { showToast('Your cart is empty.', 'error'); return; }
  // Cash payment requires a logged-in account; online payment (Stripe) works for guests too
  if (!currentUser && checkoutPayment === 'cash') {
    showToast('Please sign in to place a cash order.', 'info');
    openAuthModal('login');
    return;
  }

  if (checkoutOrderMethod === 'delivery') {
    if (!document.getElementById('deliveryName').value.trim() ||
        !document.getElementById('deliveryPhone').value.trim() ||
        !document.getElementById('deliveryAddress').value.trim() ||
        !document.getElementById('deliveryCity').value.trim()) {
      showToast('Please fill all delivery details.', 'error'); return;
    }
  } else {
    if (!document.getElementById('pickupName').value.trim()) { showToast('Please enter your name for pickup.', 'error'); return; }
  }

  const sub = getCartSubtotal();
  const fee = checkoutOrderMethod === 'delivery' ? DELIVERY_FEE : 0;
  const total = Math.max(0, sub + fee - promoDiscount);
  const orderId = 'MC' + Date.now().toString().slice(-6);

  const guestDisplayName = checkoutOrderMethod === 'delivery'
    ? (document.getElementById('deliveryName').value.trim() || 'Guest')
    : (document.getElementById('pickupName').value.trim() || 'Guest');
  const orderData = {
    id: orderId,
    user_id: currentUser ? currentUser.id : null,
    user_name: (currentUser && currentProfile) ? (currentProfile.first_name + ' ' + currentProfile.last_name) : guestDisplayName,
    user_email: currentUser ? currentUser.email : 'guest',
    items: cart,
    method: checkoutOrderMethod,
    payment: checkoutPayment,
    subtotal: sub,
    delivery_fee: fee,
    total,
    status: checkoutPayment === 'online' ? 'pending_payment' : 'pending',
    notes: document.getElementById('orderNotes').value.trim(),
    address: checkoutOrderMethod === 'delivery' ? {
      name: document.getElementById('deliveryName').value.trim(),
      phone: document.getElementById('deliveryPhone').value.trim(),
      street: document.getElementById('deliveryAddress').value.trim(),
      city: document.getElementById('deliveryCity').value.trim(),
      zip: document.getElementById('deliveryZip').value.trim()
    } : {
      name: document.getElementById('pickupName').value.trim(),
      phone: document.getElementById('pickupPhone').value.trim()
    },
    promo_code: currentPromoCode ? currentPromoCode.code : null,
    promo_discount: promoDiscount
  };

  showLoading('Placing order...');
  const { error } = await sb.from('orders').insert([orderData]);
  if (error) { hideLoading(); showToast('Failed to place order: ' + error.message, 'error'); return; }

  // Increment promo usage
  if (currentPromoCode) {
    await sb.from('promo_codes').update({ used_count: (currentPromoCode.used_count || 0) + 1 }).eq('id', currentPromoCode.id);
  }

  // ── Online payment → redirect to Stripe Checkout ──
  if (checkoutPayment === 'online') {
    showLoading('Redirecting to Stripe...');
    try {
      const { data: fnData, error: fnError } = await sb.functions.invoke('create-checkout', {
        body: { orderId, items: cart, deliveryFee: fee, promoDiscount }
      });
      hideLoading();
      if (fnError) {
        let msg = fnError.message || 'Unknown error';
        try { if (fnError.context) { const t = await fnError.context.text(); if (t) msg = t; } } catch {}
        showToast('Payment error: ' + msg, 'error');
        await sb.from('orders').update({ status: 'cancelled' }).eq('id', orderId);
        return;
      }
      if (fnData && fnData.url) {
        localStorage.setItem('mc_pending_order', JSON.stringify({
          orderId, method: checkoutOrderMethod, payment: checkoutPayment, total
        }));
        cart = []; persistCart(); updateCartUI();
        currentPromoCode = null; promoDiscount = 0;
        window.location.href = fnData.url;
        return;
      }
      showToast('Could not get payment URL. Please try again.', 'error');
      await sb.from('orders').update({ status: 'cancelled' }).eq('id', orderId);
      return;
    } catch (e) {
      hideLoading();
      showToast('Payment error: ' + e.message, 'error');
      await sb.from('orders').update({ status: 'cancelled' }).eq('id', orderId);
      return;
    }
  }

  hideLoading();
  cart = []; persistCart(); updateCartUI();
  currentPromoCode = null; promoDiscount = 0;
  currentTrackingOrderId = orderId;

  document.getElementById('confOrderIdText').textContent = '#' + orderId;
  document.getElementById('confMethod').textContent = checkoutOrderMethod === 'delivery' ? 'Home Delivery' : 'In-Store Pickup';
  document.getElementById('confPayment').textContent = 'Cash on ' + (checkoutOrderMethod === 'delivery' ? 'Delivery' : 'Pickup');
  document.getElementById('confTime').textContent = checkoutOrderMethod === 'delivery' ? '30–45 minutes' : '10–15 minutes';
  document.getElementById('confTotal').textContent = '$' + total.toFixed(2);
  navigate('confirmation');
}
