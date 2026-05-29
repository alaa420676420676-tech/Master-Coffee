// ══════════════════════════════════════════════════
//  CART PAGE
// ══════════════════════════════════════════════════
function renderCart() {
  const empty = document.getElementById('cartEmpty');
  const content = document.getElementById('cartContent');
  if (cart.length === 0) { empty.classList.remove('hidden'); content.classList.add('hidden'); return; }
  empty.classList.add('hidden'); content.classList.remove('hidden');
  document.getElementById('cartItems').innerHTML = cart.map(item => `
    <div class="glass rounded-2xl p-4 flex items-center gap-4 cart-item-line">
      <img src="${item.image || ''}" alt="${item.name}" class="w-20 h-20 object-cover rounded-xl flex-shrink-0" loading="lazy"/>
      <div class="flex-1 min-w-0">
        <h3 class="font-display font-bold text-cream text-base">${item.name}</h3>
        <p class="text-cream-muted text-xs mb-2">${item.size}</p>
        <div class="flex items-center gap-3">
          <button onclick="updateCartQty('${item.key}',-1)" class="qty-btn"><i class="fas fa-minus text-xs"></i></button>
          <span class="text-cream text-sm font-bold w-6 text-center">${item.qty}</span>
          <button onclick="updateCartQty('${item.key}',1)" class="qty-btn"><i class="fas fa-plus text-xs"></i></button>
        </div>
      </div>
      <div class="text-right flex-shrink-0">
        <p class="gold-text font-display font-bold text-lg">$${(item.price*item.qty).toFixed(2)}</p>
        <p class="text-cream-muted text-xs">$${item.price.toFixed(2)} each</p>
        <button onclick="removeFromCart('${item.key}')" class="mt-2 text-red-400 hover:text-red-300 text-xs"><i class="fas fa-trash"></i></button>
      </div>
    </div>`).join('');
  const sub = getCartSubtotal();
  document.getElementById('cartSubtotal').textContent = '$' + sub.toFixed(2);
  document.getElementById('cartDeliveryFee').textContent = 'Calculated at checkout';
  document.getElementById('cartTotal').textContent = '$' + sub.toFixed(2);
}

function proceedToCheckout() {
  if (cart.length === 0) { showToast('Your cart is empty.', 'error'); return; }
  navigate('checkout');
}
