// Окно товара, корзина и сохранение корзины в localStorage.
// Использует menuCategories и storage из main.js.

const CART_KEY = 'pizzashop-cart';
const PIZZA_CAT = 'pizzaCategory';
const MAX_QTY = 20;


// Начало данных опций

const PIZZA_SIZES = [
  { id: '20', label: '20 см', mult: 1 },
  { id: '25', label: '25 см', mult: 1.3 },
  { id: '30', label: '30 см', mult: 1.6 }
];

// Состав пицц: снимается галочкой, бесплатно
const PIZZA_INGREDIENTS = {
  'Пепперони': ['Пепперони', 'Сыр моцарелла', 'Томатный соус'],
  'Маргарита': ['Томатный соус', 'Сыр моцарелла', 'Базилик'],
  'Четыре сыра': ['Моцарелла', 'Дор блю', 'Пармезан', 'Чеддер'],
  'Гавайская': ['Ветчина', 'Ананас', 'Сыр моцарелла'],
  'Мясная': ['Ветчина', 'Пепперони', 'Бекон', 'Говядина'],
  'Барбекю с курицей': ['Курица', 'Соус барбекю', 'Красный лук', 'Сыр моцарелла'],
  'Вегетарианская': ['Перец', 'Грибы', 'Оливки', 'Лук', 'Кукуруза'],
  'Диаволо': ['Салями', 'Перец халапеньо', 'Чили', 'Томатный соус'],
  'Морская': ['Креветки', 'Кальмары', 'Сыр моцарелла', 'Томатный соус'],
  'Грибная': ['Шампиньоны', 'Сливочный соус', 'Трюфельное масло']
};

// Дополнительные платные опции по категориям
const EXTRAS = {
  pizzaCategory: [
    { id: 'cheese', label: 'Доп. сыр', price: 12000 },
    { id: 'pepperoni', label: 'Доп. пепперони', price: 10000 },
    { id: 'mushroom', label: 'Грибы', price: 8000 },
    { id: 'olive', label: 'Оливки', price: 6000 },
    { id: 'jalapeno', label: 'Халапеньо', price: 5000 },
    { id: 'bacon', label: 'Бекон', price: 10000 },
    { id: 'basil', label: 'Базилик', price: 4000 }
  ],
  snacksCategory: [
    { id: 'bbq', label: 'Соус барбекю', price: 5000 },
    { id: 'garlic', label: 'Чесночный соус', price: 5000 },
    { id: 'cheese', label: 'Сырный соус', price: 6000 }
  ],
  drinksCategory: [
    { id: 'lemon', label: 'Лимон', price: 2000 }
  ],
  saladsCategory: [
    { id: 'chicken', label: 'Курица', price: 9000 },
    { id: 'avocado', label: 'Авокадо', price: 8000 },
    { id: 'egg', label: 'Яйцо', price: 4000 }
  ],
  dessertsCategory: [
    { id: 'cream', label: 'Взбитые сливки', price: 4000 },
    { id: 'berries', label: 'Ягоды', price: 6000 },
    { id: 'chocolate', label: 'Шоколадный соус', price: 3000 }
  ],
  setsCategory: [],
  saucesCategory: []
};

// Конец данных опций



// Начало словаря позиций

const priceOf = text => Number(text.replace(/\D/g, ''));
const formatPrice = n => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} сум`;

// Все позиции меню по id вида «pizzaCategory-3»
const ITEMS = {};
Object.entries(menuCategories).forEach(([cat, list]) => {
  list.forEach((item, i) => {
    const id = `${cat}-${i + 1}`;
    ITEMS[id] = {
      id,
      cat,
      name: item.identifier,
      img: item.imgSrc,
      description: item.description || '',
      basePrice: priceOf(item.price),
      sizes: cat === PIZZA_CAT ? PIZZA_SIZES : null,
      ingredients: cat === PIZZA_CAT ? (PIZZA_INGREDIENTS[item.identifier] || []) : [],
      extras: EXTRAS[cat] || []
    };
  });
});

// Конец словаря позиций



// Начало корзины

const newUid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clampQty = n => Math.min(MAX_QTY, Math.max(1, Math.round(Number(n) || 1)));

// Проверяем данные из localStorage: на случай старых или испорченных записей
function sanitizeLine(line) {
  const item = line && ITEMS[line.id];
  if (!item) return null;
  const size = item.sizes
    ? (item.sizes.some(s => s.id === line.size) ? line.size : item.sizes[0].id)
    : null;
  return {
    uid: String(line.uid || newUid()),
    id: item.id,
    qty: clampQty(line.qty),
    size,
    removed: Array.isArray(line.removed) ? line.removed.filter(r => item.ingredients.includes(r)) : [],
    extras: Array.isArray(line.extras) ? line.extras.filter(e => item.extras.some(x => x.id === e)) : []
  };
}

function loadCart() {
  let raw = [];
  try {
    raw = JSON.parse(storage.get(CART_KEY, '[]'));
  } catch (e) {
    raw = [];
  }
  return Array.isArray(raw) ? raw.map(sanitizeLine).filter(Boolean) : [];
}

let cart = loadCart();

function saveCart() {
  storage.set(CART_KEY, JSON.stringify(cart));
}

// Одинаковые конфигурации склеиваем в одну строку с суммой количества
const configKey = l => `${l.id}|${l.size}|${[...l.removed].sort().join(',')}|${[...l.extras].sort().join(',')}`;

function mergeCart() {
  const merged = new Map();
  cart.forEach(line => {
    const key = configKey(line);
    if (merged.has(key)) merged.get(key).qty = clampQty(merged.get(key).qty + line.qty);
    else merged.set(key, { ...line });
  });
  cart = [...merged.values()];
}

// Цена одной позиции с учетом размера и добавок
function unitPrice({ id, size, extras }) {
  const item = ITEMS[id];
  const mult = item.sizes ? item.sizes.find(s => s.id === size).mult : 1;
  const base = Math.round((item.basePrice * mult) / 1000) * 1000;
  const extrasSum = extras.reduce((sum, e) => sum + item.extras.find(x => x.id === e).price, 0);
  return base + extrasSum;
}

const cartTotal = () => cart.reduce((sum, l) => sum + unitPrice(l) * l.qty, 0);
const cartCount = () => cart.reduce((sum, l) => sum + l.qty, 0);

// Краткое описание позиции в корзине: размер, без чего, что добавлено
function lineMeta(line) {
  const item = ITEMS[line.id];
  const parts = [];
  if (item.sizes) parts.push(item.sizes.find(s => s.id === line.size).label);
  if (line.removed.length) parts.push(`без: ${line.removed.map(r => r.toLowerCase()).join(', ')}`);
  if (line.extras.length) {
    parts.push(`+ ${line.extras.map(e => item.extras.find(x => x.id === e).label.toLowerCase()).join(', ')}`);
  }
  return parts.join(' · ');
}

// Конец корзины



// Начало окон

const productModal = document.getElementById('product-modal'),
  productBody = productModal.querySelector('.product-body'),
  productTotal = productModal.querySelector('.product-total'),
  productSubmit = productModal.querySelector('.product-submit'),
  cartModal = document.getElementById('cart-modal'),
  cartList = cartModal.querySelector('.cart-list'),
  cartTotalEl = cartModal.querySelector('.cart-total'),
  cartCheckout = cartModal.querySelector('.cart-checkout'),
  cartNotice = cartModal.querySelector('.auth-notice'),
  badge = document.querySelector('.order-count');

let draft = null;          // редактируемая конфигурация в окне товара
let editUid = null;        // uid строки корзины, если окно открыто для редактирования
let returnToCart = false;  // вернуться в корзину после закрытия окна товара

function openModal(modal, trigger) {
  modal._trigger = trigger;
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll');
  modal.querySelector('.modal-close').focus();
}

function closeModal(modal) {
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  if (!document.querySelector('.modal.open')) document.body.classList.remove('no-scroll');
  if (modal._trigger && modal._trigger.isConnected) modal._trigger.focus();
}

function updateBadge() {
  const count = cartCount();
  badge.textContent = count;
  badge.hidden = count === 0;
}

// --- Окно товара ---

function renderProductTotal() {
  productTotal.textContent = formatPrice(unitPrice(draft) * draft.qty);
}

function renderProduct(item) {
  productBody.innerHTML = `
    <div class="product-head">
      <img class="product-img" src="${item.img}" alt="${item.name}">
      <div>
        <h2 class="auth-title product-title">${item.name}</h2>
        ${item.description ? `<p class="product-desc">${item.description}</p>` : ''}
      </div>
    </div>

    ${item.sizes ? `
    <div class="product-section">
      <div class="product-label">Размер</div>
      <div class="size-switch">
        ${item.sizes.map(s => `
          <button type="button" class="size-switch_item${s.id === draft.size ? ' active' : ''}" data-size="${s.id}">${s.label}</button>`).join('')}
      </div>
    </div>` : ''}

    ${item.ingredients.length ? `
    <div class="product-section">
      <div class="product-label">Состав <span>уберите галочку, чтобы исключить</span></div>
      <div class="option-grid">
        ${item.ingredients.map(ing => `
          <label class="option">
            <input type="checkbox" data-ingredient="${ing}" ${draft.removed.includes(ing) ? '' : 'checked'}>
            <span>${ing}</span>
          </label>`).join('')}
      </div>
    </div>` : ''}

    ${item.extras.length ? `
    <div class="product-section">
      <div class="product-label">Добавить</div>
      <div class="option-list">
        ${item.extras.map(x => `
          <label class="option">
            <input type="checkbox" data-extra="${x.id}" ${draft.extras.includes(x.id) ? 'checked' : ''}>
            <span>${x.label}</span>
            <b>+${formatPrice(x.price)}</b>
          </label>`).join('')}
      </div>
    </div>` : ''}

    <div class="product-section">
      <div class="product-label">Количество</div>
      <div class="qty">
        <button type="button" data-qty="-1" aria-label="Меньше">&minus;</button>
        <span class="qty-value">${draft.qty}</span>
        <button type="button" data-qty="1" aria-label="Больше">+</button>
      </div>
    </div>`;

  productSubmit.textContent = editUid ? 'Сохранить' : 'В корзину';
  renderProductTotal();
}

function openProduct(id, { uid = null, fromCart = false, trigger = null } = {}) {
  const item = ITEMS[id];
  const existing = uid ? cart.find(l => l.uid === uid) : null;

  draft = existing
    ? { id, qty: existing.qty, size: existing.size, removed: [...existing.removed], extras: [...existing.extras] }
    : { id, qty: 1, size: item.sizes ? item.sizes[0].id : null, removed: [], extras: [] };
  editUid = existing ? uid : null;
  returnToCart = fromCart;

  renderProduct(item);
  openModal(productModal, trigger);
}

function closeProduct() {
  closeModal(productModal);
  if (returnToCart) {
    returnToCart = false;
    openCart();
  }
}

productBody.addEventListener('click', e => {
  const sizeBtn = e.target.closest('[data-size]');
  if (sizeBtn) {
    draft.size = sizeBtn.dataset.size;
    productBody.querySelectorAll('[data-size]').forEach(b => b.classList.toggle('active', b === sizeBtn));
    renderProductTotal();
    return;
  }

  const qtyBtn = e.target.closest('[data-qty]');
  if (qtyBtn) {
    draft.qty = clampQty(draft.qty + Number(qtyBtn.dataset.qty));
    productBody.querySelector('.qty-value').textContent = draft.qty;
    renderProductTotal();
  }
});

productBody.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.ingredient) {
    draft.removed = t.checked
      ? draft.removed.filter(r => r !== t.dataset.ingredient)
      : [...draft.removed, t.dataset.ingredient];
  }
  if (t.dataset.extra) {
    draft.extras = t.checked
      ? [...draft.extras, t.dataset.extra]
      : draft.extras.filter(x => x !== t.dataset.extra);
  }
  renderProductTotal();
});

productSubmit.addEventListener('click', () => {
  const config = { id: draft.id, qty: draft.qty, size: draft.size, removed: draft.removed, extras: draft.extras };

  if (editUid) {
    const index = cart.findIndex(l => l.uid === editUid);
    if (index !== -1) cart[index] = { ...config, uid: editUid };
  } else {
    cart.push({ ...config, uid: newUid() });
  }

  mergeCart();
  saveCart();
  updateBadge();
  closeProduct();
});

// --- Окно корзины ---

function lineTemplate(line) {
  const item = ITEMS[line.id];
  return `
    <div class="cart-line" data-uid="${line.uid}">
      <button type="button" class="cart-line_main" data-action="edit">
        <img src="${item.img}" alt="${item.name}">
        <span class="cart-line_info">
          <span class="cart-line_name">${item.name}</span>
          ${lineMeta(line) ? `<span class="cart-line_meta">${lineMeta(line)}</span>` : ''}
          <span class="cart-line_price">${formatPrice(unitPrice(line) * line.qty)}</span>
        </span>
      </button>
      <div class="qty">
        <button type="button" data-action="dec" aria-label="Меньше">&minus;</button>
        <span class="qty-value">${line.qty}</span>
        <button type="button" data-action="inc" aria-label="Больше">+</button>
      </div>
      <button type="button" class="cart-line_remove" data-action="remove" aria-label="Удалить">&times;</button>
    </div>`;
}

function renderCart() {
  cartList.innerHTML = cart.length
    ? cart.map(lineTemplate).join('')
    : '<p class="cart-empty">Корзина пуста. Выберите что-нибудь в меню.</p>';
  cartTotalEl.textContent = formatPrice(cartTotal());
  cartCheckout.disabled = cart.length === 0;
  cartNotice.textContent = '';
}

function openCart(trigger = null) {
  renderCart();
  openModal(cartModal, trigger);
}

function closeCart() {
  closeModal(cartModal);
}

cartList.addEventListener('click', e => {
  const lineEl = e.target.closest('.cart-line');
  if (!lineEl) return;
  const line = cart.find(l => l.uid === lineEl.dataset.uid);
  if (!line) return;

  const action = e.target.closest('[data-action]');
  const name = action ? action.dataset.action : null;

  if (name === 'inc' || name === 'dec') {
    line.qty = clampQty(line.qty + (name === 'inc' ? 1 : -1));
  } else if (name === 'remove') {
    cart = cart.filter(l => l !== line);
  } else if (name === 'edit') {
    closeCart();
    openProduct(line.id, { uid: line.uid, fromCart: true, trigger: lineEl });
    return;
  } else {
    return;
  }

  saveCart();
  updateBadge();
  renderCart();
});

cartCheckout.addEventListener('click', () => {
  // Оформление не отправляется: демонстрация
  cartNotice.textContent = `Демо-режим: заказ на ${formatPrice(cartTotal())} не отправлен.`;
});

// --- Открытие и закрытие ---

// Карточка меню открывает окно товара (мышь и клавиатура)
document.querySelector('.content').addEventListener('click', e => {
  const card = e.target.closest('.menu-list_item[data-id]');
  if (card) openProduct(card.dataset.id, { trigger: card });
});

document.querySelector('.content').addEventListener('keydown', e => {
  const card = e.target.closest('.menu-list_item[data-id]');
  if (card && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    openProduct(card.dataset.id, { trigger: card });
  }
});

document.querySelectorAll('[data-open-cart]').forEach(btn => {
  btn.addEventListener('click', () => openCart(btn));
});

productModal.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', closeProduct));
cartModal.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', closeCart));

// Escape закрывает верхнее окно (окно входа закрывается в auth.js)
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (productModal.classList.contains('open')) closeProduct();
  else if (cartModal.classList.contains('open')) closeCart();
});

mergeCart();
saveCart();
updateBadge();
