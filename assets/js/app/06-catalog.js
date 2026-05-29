// ══════════════════════════════════════════════════
//  PRODUCTS (Supabase)
// ══════════════════════════════════════════════════
let productsCache = null;

async function getProducts() {
  if (productsCache) return productsCache;
  const { data } = await sb.from('products').select('*').order('created_at');
  productsCache = (data || []).map(p => ({
    ...p,
    sizes: Array.isArray(p.sizes) ? p.sizes : JSON.parse(p.sizes || '[]')
  }));
  return productsCache;
}
function invalidateProductsCache() { productsCache = null; }

async function renderFeaturedCoffees() {
  const allProducts = (await getProducts()).filter(p => p.available);
  // Build category list dynamically from products
  const catSet = new Set(allProducts.map(p => p.category));
  const homeCats = ['All', ...catSet];
  // Render filter chips
  const filtersEl = document.getElementById('homeCategoryFilters');
  if (filtersEl) {
    filtersEl.innerHTML = homeCats.map(c =>
      `<button onclick="filterHomeCategory('${c}')" class="category-chip ${c === currentHomeCategory ? 'active' : ''}" id="hcat-${c.replace(/\s+/g,'-')}">${c}</button>`
    ).join('');
  }
  // Filter products
  const filtered = currentHomeCategory === 'All'
    ? allProducts
    : allProducts.filter(p => p.category === currentHomeCategory);
  document.getElementById('featuredCoffees').innerHTML = filtered.map(renderCoffeeCard).join('');
}

function filterHomeCategory(cat) {
  currentHomeCategory = cat;
  // Update active chip
  document.querySelectorAll('[id^="hcat-"]').forEach(b => b.classList.remove('active'));
  const btn = document.getElementById('hcat-' + cat.replace(/\s+/g, '-'));
  if (btn) btn.classList.add('active');
  // Re-render grid only (skip re-rendering chips to avoid flicker)
  getProducts().then(all => {
    const avail = all.filter(p => p.available);
    const filtered = cat === 'All' ? avail : avail.filter(p => p.category === cat);
    document.getElementById('featuredCoffees').innerHTML = filtered.map(renderCoffeeCard).join('');
  });
}

async function renderCategoryFilters() {
  const products = await getProducts();
  const cats = ['All', ...new Set(products.filter(p => p.available).map(p => p.category))];
  document.getElementById('categoryFilters').innerHTML = cats.map(c =>
    `<button onclick="filterCategory('${c}')" class="category-chip ${c === currentMenuCategory ? 'active' : ''}" id="cat-${c.replace(/\s+/g,'-')}">${c}</button>`
  ).join('');
}

async function renderMenuGrid() {
  const products = await getProducts();
  let filtered = currentMenuCategory === 'All'
    ? products.filter(p => p.available)
    : products.filter(p => p.available && p.category === currentMenuCategory);
  // Apply live search filter
  if (currentSearchQuery) {
    const q = currentSearchQuery.toLowerCase();
    filtered = filtered.filter(p =>
      (p.name || '').toLowerCase().includes(q) ||
      (p.category || '').toLowerCase().includes(q) ||
      (p.description || '').toLowerCase().includes(q)
    );
  }
  const grid = document.getElementById('menuGrid');
  const empty = document.getElementById('menuEmpty');
  const countEl = document.getElementById('searchResultCount');
  if (filtered.length === 0) {
    grid.innerHTML = '';
    empty.classList.remove('hidden');
    const emptyText = document.getElementById('menuEmptyText');
    if (emptyText) emptyText.textContent = currentSearchQuery ? `No results for "${currentSearchQuery}"` : 'No coffees in this category.';
    if (countEl) countEl.classList.add('hidden');
  } else {
    empty.classList.add('hidden');
    grid.innerHTML = filtered.map((p, i) => renderCoffeeCard(p, i)).join('');
    if (currentSearchQuery && countEl) {
      countEl.textContent = `${filtered.length} result${filtered.length !== 1 ? 's' : ''} for "${currentSearchQuery}"`;
      countEl.classList.remove('hidden');
    } else if (countEl) countEl.classList.add('hidden');
  }
}

function onMenuSearch(val) {
  currentSearchQuery = val.trim();
  const clearBtn = document.getElementById('searchClearBtn');
  if (clearBtn) clearBtn.classList.toggle('hidden', !currentSearchQuery);
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => { renderMenuGrid(); }, 200);
}

function clearMenuSearch() {
  currentSearchQuery = '';
  const inp = document.getElementById('menuSearchInput');
  if (inp) inp.value = '';
  const clearBtn = document.getElementById('searchClearBtn');
  if (clearBtn) clearBtn.classList.add('hidden');
  const countEl = document.getElementById('searchResultCount');
  if (countEl) countEl.classList.add('hidden');
  renderMenuGrid();
}

function filterCategory(cat) {
  currentMenuCategory = cat;
  document.querySelectorAll('.category-chip').forEach(b => b.classList.remove('active'));
  const btn = document.getElementById('cat-' + cat.replace(/\s+/g, '-'));
  if (btn) btn.classList.add('active');
  renderMenuGrid();
  // Clear search when switching categories
  if (currentSearchQuery) { clearMenuSearch(); }
}

function renderCoffeeCard(product, idx = 0) {
  const sizes = Array.isArray(product.sizes) ? product.sizes : [];
  const minPrice = sizes.length > 0 ? Math.min(...sizes.map(s => s.price)) : 0;
  return `
    <div class="glass rounded-2xl overflow-hidden card-hover cursor-pointer card-appear" style="animation-delay:${Math.min(idx * 0.05, 0.3)}s" onclick="openCoffeeModal('${product.id}')">
      <div class="relative h-48 overflow-hidden">
        <img src="${product.image || 'https://placehold.co/400x300/1A1008/C9A84C?text=Coffee'}" alt="${product.name}" class="w-full h-full object-cover transition-transform duration-500 hover:scale-105" loading="lazy"/>
        <div class="absolute inset-0" style="background:linear-gradient(to top,rgba(13,10,7,0.6) 0%,transparent 60%)"></div>
        <div class="absolute top-3 left-3 glass rounded-full px-3 py-1 text-xs text-gold">${product.category}</div>
      </div>
      <div class="p-4">
        <h3 class="font-display text-lg font-bold text-cream mb-1">${product.name}</h3>
        <p class="text-cream-muted text-xs mb-3 line-clamp-2 leading-relaxed">${product.description || ''}</p>
        <div class="flex flex-wrap gap-1 mb-3">${sizes.map(s => `<span class="text-xs glass-light rounded-full px-2 py-0.5 text-cream-muted">${s.label}</span>`).join('')}</div>
        <div class="flex items-center justify-between">
          <div><span class="text-xs text-cream-muted">from</span><span class="gold-text font-display font-bold text-lg ml-1">$${minPrice.toFixed(2)}</span></div>
          <button class="btn-gold w-9 h-9 rounded-full flex items-center justify-center shadow-lg" onclick="event.stopPropagation(); quickAdd('${product.id}')"><i class="fas fa-plus text-sm"></i></button>
        </div>
      </div>
    </div>`;
}
