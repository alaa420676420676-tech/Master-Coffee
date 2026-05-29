// ══════════════════════════════════════════════════
//  CART (localStorage only for session)
// ══════════════════════════════════════════════════
function loadCart() { cart = JSON.parse(localStorage.getItem('mc_cart') || '[]'); updateCartUI(); }
function persistCart() { localStorage.setItem('mc_cart', JSON.stringify(cart)); }
function getCartSubtotal() { return cart.reduce((s, i) => s + i.price * i.qty, 0); }
function updateCartUI() {
  const total = cart.reduce((s, i) => s + i.qty, 0);
  const badge = document.getElementById('cartBadge');
  if (total > 0) { badge.textContent = total; badge.classList.remove('hidden'); }
  else badge.classList.add('hidden');
}
