// ══════════════════════════════════════════════════
//  PRODUCTS ADMIN
// ══════════════════════════════════════════════════
async function quickAddCoffee() {
  const name = document.getElementById('qaName').value.trim();
  const category = document.getElementById('qaCategory').value.trim();
  const price = parseFloat(document.getElementById('qaPrice').value);
  const imageUrl = document.getElementById('qaImageUrl').value.trim();
  if (!name) { showToast('Coffee name is required.', 'error'); return; }
  if (!category) { showToast('Category is required.', 'error'); return; }
  if (isNaN(price) || price <= 0) { showToast('Enter a valid price.', 'error'); return; }
  const image = imageUrl || 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=400&h=300&fit=crop&q=80';
  showLoading('Adding coffee...');
  const { error } = await sb.from('products').insert([{
    id: 'p' + Date.now(), name, category,
    description: name + ' — freshly crafted with premium ingredients.',
    image, sizes: [{ label: 'Regular', price }], available: true
  }]);
  hideLoading();
  if (error) { showToast('Error: ' + error.message, 'error'); return; }
  invalidateProductsCache();
  document.getElementById('qaName').value = '';
  document.getElementById('qaCategory').value = '';
  document.getElementById('qaPrice').value = '';
  document.getElementById('qaImageUrl').value = '';
  renderDashProducts();
  renderDashboard();
  showToast(name + ' added to menu!', 'success');
}

async function renderDashProducts() {
  const products = await getProducts();
  const el = document.getElementById('dashProductsList');
  const empty = document.getElementById('dashProductsEmpty');
  const emptyText = document.getElementById('dashProductsEmptyText');
  const cats = [...new Set(products.map(p => p.category))].sort((a, b) => a.localeCompare(b));
  document.getElementById('categoryDatalist').innerHTML = cats.map(c => `<option value="${c}">`).join('');
  const qaList = document.getElementById('qaCategoryList');
  if (qaList) qaList.innerHTML = cats.map(c => `<option value="${c}">`).join('');
  const statTotal = document.getElementById('productStatTotal');
  const statActive = document.getElementById('productStatActive');
  const statHidden = document.getElementById('productStatHidden');
  const statCategories = document.getElementById('productStatCategories');
  if (statTotal) statTotal.textContent = products.length;
  if (statActive) statActive.textContent = products.filter(p => p.available).length;
  if (statHidden) statHidden.textContent = products.filter(p => !p.available).length;
  if (statCategories) statCategories.textContent = cats.length;

  const catFilter = document.getElementById('productAdminCategoryFilter');
  if (catFilter) {
    const selectedCategory = catFilter.value || '';
    catFilter.innerHTML = `<option value="">All Categories</option>${cats.map(c => `<option value="${c}">${c}</option>`).join('')}`;
    catFilter.value = cats.includes(selectedCategory) ? selectedCategory : '';
  }

  if (products.length === 0) {
    el.innerHTML = '';
    if (emptyText) emptyText.textContent = 'No products yet.';
    empty.classList.remove('hidden');
    return;
  }

  const q = (document.getElementById('productAdminSearch')?.value || '').trim().toLowerCase();
  const category = document.getElementById('productAdminCategoryFilter')?.value || '';
  const status = document.getElementById('productAdminStatusFilter')?.value || '';
  const sort = document.getElementById('productAdminSort')?.value || 'newest';

  let filteredProducts = products.filter(p => {
    if (q) {
      const hay = `${(p.name || '').toLowerCase()} ${(p.category || '').toLowerCase()} ${(p.description || '').toLowerCase()}`;
      if (!hay.includes(q)) return false;
    }
    if (category && p.category !== category) return false;
    if (status === 'live' && !p.available) return false;
    if (status === 'hidden' && p.available) return false;
    return true;
  });

  filteredProducts.sort((a, b) => {
    if (sort === 'name_asc') return (a.name || '').localeCompare(b.name || '');
    if (sort === 'name_desc') return (b.name || '').localeCompare(a.name || '');
    if (sort === 'price_asc') return getProductBasePrice(a) - getProductBasePrice(b);
    if (sort === 'price_desc') return getProductBasePrice(b) - getProductBasePrice(a);
    return new Date(b.created_at || 0) - new Date(a.created_at || 0);
  });

  if (filteredProducts.length === 0) {
    el.innerHTML = '';
    if (emptyText) emptyText.textContent = 'No products match your current filters.';
    empty.classList.remove('hidden');
    return;
  }

  empty.classList.add('hidden');
  el.innerHTML = filteredProducts.map(p => {
    const pid = String(p.id || '').replace(/'/g, "\\'");
    const sizes = Array.isArray(p.sizes) ? p.sizes : [];
    const basePrice = getProductBasePrice(p);
    return `
    <div class="glass rounded-2xl overflow-hidden">
      <div class="relative h-36"><img src="${p.image||'https://placehold.co/400x200/1A1008/C9A84C?text=Coffee'}" alt="${p.name}" class="w-full h-full object-cover" loading="lazy"/>
        <div class="absolute inset-0" style="background:linear-gradient(to top,rgba(13,10,7,0.8) 0%,transparent 60%)"></div>
        <div class="absolute top-3 left-3 text-xs glass rounded-full px-2 py-0.5 ${p.available?'text-green-400':'text-red-400'}">${p.available?'● Live':'● Hidden'}</div>
        <div class="absolute top-3 right-3 text-xs glass rounded-full px-2 py-0.5 text-gold">${p.category}</div>
      </div>
      <div class="p-4">
        <h3 class="font-display font-bold text-cream text-base mb-1">${p.name}</h3>
        <p class="text-cream-muted text-xs mb-3 line-clamp-2">${p.description||''}</p>
        <div class="text-xs text-cream-muted mb-2">From <span class="text-gold font-bold">$${basePrice.toFixed(2)}</span></div>
        <div class="space-y-1 mb-3">${sizes.map(s=>`<div class="flex justify-between text-xs"><span class="text-cream-muted">${s.label}</span><span class="text-gold font-bold">$${s.price.toFixed(2)}</span></div>`).join('')}</div>
        <div class="flex gap-2 flex-wrap">
          <button onclick="openProductModal('${pid}')" class="flex-1 btn-outline-gold py-2 rounded-xl text-xs font-medium"><i class="fas fa-edit mr-1"></i>Edit</button>
          <button onclick="toggleProductAvailability('${pid}', ${p.available ? 'false' : 'true'})" class="py-2 px-3 rounded-xl text-xs border transition-colors ${p.available ? 'text-yellow-300 border-yellow-300 border-opacity-40 hover:bg-yellow-400 hover:bg-opacity-10' : 'text-green-400 border-green-400 border-opacity-40 hover:bg-green-500 hover:bg-opacity-10'}"><i class="fas ${p.available ? 'fa-eye-slash' : 'fa-eye'}"></i></button>
          <button onclick="deleteProduct('${pid}')" class="py-2 px-3 rounded-xl text-xs text-red-400 border border-red-400 border-opacity-40 hover:bg-red-500 hover:bg-opacity-10 transition-colors"><i class="fas fa-trash"></i></button>
        </div>
      </div>
    </div>`;
  }).join('');
}

function getProductBasePrice(product) {
  const sizes = Array.isArray(product.sizes) ? product.sizes : [];
  const valid = sizes.map(s => parseFloat(s.price)).filter(v => !Number.isNaN(v));
  if (valid.length === 0) return 0;
  return Math.min(...valid);
}

function clearProductFilters() {
  const search = document.getElementById('productAdminSearch');
  const category = document.getElementById('productAdminCategoryFilter');
  const status = document.getElementById('productAdminStatusFilter');
  const sort = document.getElementById('productAdminSort');
  if (search) search.value = '';
  if (category) category.value = '';
  if (status) status.value = '';
  if (sort) sort.value = 'newest';
  renderDashProducts();
}

async function toggleProductAvailability(productId, nextValue) {
  showLoading(nextValue ? 'Publishing product...' : 'Hiding product...');
  const { error } = await sb.from('products').update({ available: nextValue }).eq('id', productId);
  hideLoading();
  if (error) { showToast('Error: ' + error.message, 'error'); return; }
  invalidateProductsCache();
  renderDashProducts();
  renderDashboard();
  showToast(nextValue ? 'Product is now live.' : 'Product has been hidden.', 'success');
}

async function openProductModal(productId) {
  document.getElementById('productModalTitle').innerHTML = productId ? 'Edit <span class="gold-text italic">Coffee</span>' : 'Add <span class="gold-text italic">Coffee</span>';
  document.getElementById('productEditId').value = productId || '';
  if (productId) {
    const products = await getProducts();
    const p = products.find(pr => pr.id === productId);
    if (!p) return;
    document.getElementById('productName').value = p.name;
    document.getElementById('productCategory').value = p.category;
    document.getElementById('productDesc').value = p.description || '';
    document.getElementById('productImageUrl').value = p.image || '';
    document.getElementById('productImgPreview').src = p.image || 'https://placehold.co/80x80/1A1008/C9A84C?text=Coffee';
    document.getElementById('productAvailable').checked = p.available;
    renderSizeRows(Array.isArray(p.sizes) ? p.sizes : []);
  } else {
    document.getElementById('productName').value = '';
    document.getElementById('productCategory').value = '';
    document.getElementById('productDesc').value = '';
    document.getElementById('productImageUrl').value = '';
    document.getElementById('productImgPreview').src = 'https://placehold.co/80x80/1A1008/C9A84C?text=Coffee';
    document.getElementById('productAvailable').checked = true;
    renderSizeRows([{ label: '', price: '' }]);
  }
  document.getElementById('productModal').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeProductModal(e) {
  if (!e || e.target === document.getElementById('productModal')) {
    document.getElementById('productModal').classList.add('hidden');
    document.body.style.overflow = '';
  }
}

function renderSizeRows(sizes) {
  document.getElementById('sizesContainer').innerHTML = sizes.map((s, i) => `
    <div class="flex gap-2 items-center" id="srow-${i}">
      <input type="text" class="input-gold flex-1 rounded-xl px-3 py-2 text-sm size-label" placeholder="e.g. Medium · 400ml" value="${s.label||''}"/>
      <div class="relative"><span class="absolute left-3 top-1/2 -translate-y-1/2 text-cream-muted text-sm">$</span><input type="number" class="input-gold w-24 rounded-xl pl-7 pr-3 py-2 text-sm size-price" placeholder="0.00" value="${s.price||''}" min="0" step="0.5"/></div>
      <button onclick="removeSizeRow(${i})" class="w-8 h-8 rounded-full border border-red-400 border-opacity-40 text-red-400 hover:bg-red-500 hover:bg-opacity-10 flex items-center justify-center transition-colors text-xs"><i class="fas fa-times"></i></button>
    </div>`).join('');
}

function addSizeRow() {
  const c = document.getElementById('sizesContainer');
  const count = c.children.length;
  const div = document.createElement('div');
  div.className = 'flex gap-2 items-center';
  div.id = 'srow-' + count;
  div.innerHTML = `<input type="text" class="input-gold flex-1 rounded-xl px-3 py-2 text-sm size-label" placeholder="e.g. Large · 500ml"/><div class="relative"><span class="absolute left-3 top-1/2 -translate-y-1/2 text-cream-muted text-sm">$</span><input type="number" class="input-gold w-24 rounded-xl pl-7 pr-3 py-2 text-sm size-price" placeholder="0.00" min="0" step="0.5"/></div><button onclick="removeSizeRow(${count})" class="w-8 h-8 rounded-full border border-red-400 border-opacity-40 text-red-400 hover:bg-red-500 hover:bg-opacity-10 flex items-center justify-center transition-colors text-xs"><i class="fas fa-times"></i></button>`;
  c.appendChild(div);
}

function removeSizeRow(idx) { const r = document.getElementById('srow-' + idx); if(r) r.remove(); }
function previewProductImg(url) { if(url) document.getElementById('productImgPreview').src = url; }
function handleProductImageUpload(event) {
  const file = event.target.files[0]; if(!file) return;
  const reader = new FileReader();
  reader.onload = e => { document.getElementById('productImgPreview').src = e.target.result; document.getElementById('productImageUrl').value = e.target.result; };
  reader.readAsDataURL(file);
}

async function saveProduct() {
  const name = document.getElementById('productName').value.trim();
  const category = document.getElementById('productCategory').value.trim();
  const desc = document.getElementById('productDesc').value.trim();
  const image = document.getElementById('productImageUrl').value.trim() || `https://placehold.co/400x300/1A1008/C9A84C?text=${encodeURIComponent(name)}`;
  const available = document.getElementById('productAvailable').checked;
  if (!name || !category) { showToast('Name and category are required.', 'error'); return; }
  const labels = document.querySelectorAll('.size-label');
  const prices = document.querySelectorAll('.size-price');
  const sizes = [];
  for (let i = 0; i < labels.length; i++) {
    const lbl = labels[i].value.trim(); const prc = parseFloat(prices[i].value);
    if (lbl && !isNaN(prc)) sizes.push({ label: lbl, price: prc });
  }
  if (sizes.length === 0) { showToast('Add at least one size.', 'error'); return; }
  const editId = document.getElementById('productEditId').value;
  showLoading('Saving...');
  let error;
  if (editId) {
    ({ error } = await sb.from('products').update({ name, category, description: desc, image, sizes, available }).eq('id', editId));
  } else {
    ({ error } = await sb.from('products').insert([{ id: 'p' + Date.now(), name, category, description: desc, image, sizes, available }]));
  }
  hideLoading();
  if (error) { showToast('Error: ' + error.message, 'error'); return; }
  invalidateProductsCache();
  closeProductModal();
  renderDashProducts();
  renderDashboard();
  showToast(editId ? 'Coffee updated!' : 'Coffee added to menu!', 'success');
}

async function deleteProduct(productId) {
  if (!confirm('Delete this coffee from the menu?')) return;
  showLoading('Deleting...');
  const { error } = await sb.from('products').delete().eq('id', productId);
  hideLoading();
  if (error) { showToast('Error: ' + error.message, 'error'); return; }
  invalidateProductsCache();
  renderDashProducts();
  renderDashboard();
  showToast('Coffee removed from menu.', 'info');
}
