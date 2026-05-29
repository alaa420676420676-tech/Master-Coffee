// ══════════════════════════════════════════════════
//  COFFEE MODAL
// ══════════════════════════════════════════════════
async function openCoffeeModal(productId) {
  const products = await getProducts();
  const product = products.find(p => p.id === productId);
  if (!product) return;
  selectedCoffeeForModal = product;
  modalQtyVal = 1;
  const sizes = Array.isArray(product.sizes) ? product.sizes : [];
  document.getElementById('modalImg').src = product.image || 'https://placehold.co/600x300/1A1008/C9A84C?text=Coffee';
  document.getElementById('modalImg').alt = product.name;
  document.getElementById('modalName').textContent = product.name;
  document.getElementById('modalDesc').textContent = product.description || '';
  document.getElementById('modalCategory').textContent = product.category;
  document.getElementById('modalQtyDisplay').textContent = 1;
  modalSelectedSize = sizes[0] || null;
  document.getElementById('modalPrice').textContent = modalSelectedSize ? '$' + modalSelectedSize.price.toFixed(2) : '';
  document.getElementById('modalSizes').innerHTML = sizes.map((s, i) =>
    `<button class="size-btn px-4 py-2 rounded-xl text-sm ${i===0?'active':''}" onclick="selectModalSize(${i})" id="msize-${i}">${s.label}</button>`
  ).join('');
  document.getElementById('coffeeModal').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeCoffeeModal(e) {
  if (!e || e.target === document.getElementById('coffeeModal')) {
    document.getElementById('coffeeModal').classList.add('hidden');
    document.body.style.overflow = '';
  }
}

function selectModalSize(idx) {
  if (!selectedCoffeeForModal) return;
  const sizes = Array.isArray(selectedCoffeeForModal.sizes) ? selectedCoffeeForModal.sizes : [];
  modalSelectedSize = sizes[idx];
  document.getElementById('modalPrice').textContent = '$' + modalSelectedSize.price.toFixed(2);
  document.querySelectorAll('[id^="msize-"]').forEach(b => b.classList.remove('active'));
  const btn = document.getElementById('msize-' + idx);
  if (btn) btn.classList.add('active');
}

function modalQtyChange(delta) {
  modalQtyVal = Math.max(1, modalQtyVal + delta);
  document.getElementById('modalQtyDisplay').textContent = modalQtyVal;
}

function addToCartFromModal() {
  if (!selectedCoffeeForModal || !modalSelectedSize) return;
  if (!currentUser) { closeCoffeeModal(); showToast('Please sign in to add to cart.', 'info'); navigate('login'); return; }
  addToCart(selectedCoffeeForModal, modalSelectedSize.label, modalSelectedSize.price, modalQtyVal);
  closeCoffeeModal();
}

function quickAdd(productId) {
  if (!currentUser) { showToast('Please sign in to order.', 'info'); navigate('login'); return; }
  openCoffeeModal(productId);
}

function addToCart(product, sizeLabel, sizePrice, qty = 1) {
  const key = product.id + '|' + sizeLabel;
  const existing = cart.find(i => i.key === key);
  if (existing) existing.qty += qty;
  else cart.push({ key, productId: product.id, name: product.name, size: sizeLabel, price: sizePrice, image: product.image, qty });
  persistCart();
  updateCartUI();
  showToast(`${product.name} added to cart!`, 'success');
}

function removeFromCart(key) { cart = cart.filter(i => i.key !== key); persistCart(); updateCartUI(); renderCart(); }
function updateCartQty(key, delta) {
  const item = cart.find(i => i.key === key);
  if (item) { item.qty += delta; if (item.qty < 1) { removeFromCart(key); return; } persistCart(); updateCartUI(); renderCart(); }
}
