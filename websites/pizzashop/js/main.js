const menuNav      = document.querySelector('.menu-nav'),
    menuNavItems = document.querySelectorAll('.menu-nav_item'),
    menuLists    = document.querySelectorAll('.menu-list'),
    cityBtn      = document.querySelector('.city-btn'),
    cityBtnName  = document.querySelector('.city-btn_name'),
    cityList     = document.querySelector('.city-list'),
    deliveryItems = document.querySelectorAll('.delivery-switch_item'),
    deliveryInfo = document.querySelector('.delivery-info');


// Выход на главный сайт: запоминаем секцию, которую он должен открыть сразу
document.querySelectorAll("[data-home-section]").forEach(link => {
  link.addEventListener("click", () => {
    try { sessionStorage.setItem("start-section", link.dataset.homeSection); } catch (e) { /* без хранилища откроется главная */ }
  });
});

// Начало убирания хэштегов из URL

document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    const id = link.getAttribute('href');
    const target = id.length > 1 ? document.querySelector(id) : null;
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
      history.replaceState(null, '', window.location.pathname);
    }
  });
});

// Конец убирания хэштегов из URL



// Начало функции переключения разделов меню

// Подсветка двигается под активный таб, ширина берется у самого таба
function moveIndicator(item) {
  menuNav.style.setProperty('--indicator-left', `${item.offsetLeft}px`);
  menuNav.style.setProperty('--indicator-width', `${item.offsetWidth}px`);
}

function selectCategory(item) {
  menuNavItems.forEach(i => i.classList.toggle('active', i === item));
  menuLists.forEach(list => list.classList.toggle('active', list.id === item.dataset.category));
  moveIndicator(item);
}

menuNavItems.forEach(item => {
  item.addEventListener('click', () => selectCategory(item));
});

const activeMenuItem = () => document.querySelector('.menu-nav_item.active');
moveIndicator(activeMenuItem());
window.addEventListener('load', () => moveIndicator(activeMenuItem()));
window.addEventListener('resize', () => moveIndicator(activeMenuItem()));

// Конец функции переключения разделов меню


// Начало данных меню


const menuCategories = {
  setsCategory: [
    { identifier: 'Три пиццы от 80', imgSrc: './src/img/triple-pizza.png', description: 'Выбирайте любые три пиццы (20 см) по выгодной цене', price: 'от 80 000 сум' },
    { identifier: 'Семейный сет', imgSrc: "./src/img/menu/setsCategory-2.svg", description: 'Две пиццы 30 см, картофель фри и два напитка 0,5 л', price: '120 000 сум' },
    { identifier: 'Студенческий', imgSrc: "./src/img/menu/setsCategory-3.svg", description: 'Пицца 20 см и напиток 0,5 л', price: '65 000 сум' },
    { identifier: 'Компания', imgSrc: "./src/img/menu/setsCategory-4.svg", description: 'Четыре пиццы 30 см и два соуса на выбор', price: '190 000 сум' },
    { identifier: 'Пицца и салат', imgSrc: "./src/img/menu/setsCategory-5.svg", description: 'Пицца 25 см и салат на выбор', price: '55 000 сум' },
    { identifier: 'Пицца и картошка', imgSrc: "./src/img/menu/setsCategory-6.svg", description: 'Пицца 25 см и порция картофеля фри', price: '60 000 сум' },
    { identifier: 'Утренний', imgSrc: "./src/img/menu/setsCategory-7.svg", description: 'Две мини-пиццы и кофе', price: '45 000 сум' },
    { identifier: 'Пицца и десерт', imgSrc: "./src/img/menu/setsCategory-8.svg", description: 'Пицца 25 см и чизкейк на выбор', price: '85 000 сум' },
    { identifier: 'Лёгкий', imgSrc: "./src/img/menu/setsCategory-9.svg", description: 'Салат на выбор и напиток 0,5 л', price: '40 000 сум' },
    { identifier: 'Большой семейный', imgSrc: "./src/img/menu/setsCategory-10.svg", description: 'Пять пицц, три напитка 0,5 л и десерт', price: '250 000 сум' }
  ],
  pizzaCategory: [
    { identifier: 'Пепперони', imgSrc: './src/img/peperoni.png', description: 'Пепперони, сыр моцарелла и томатный соус', price: 'от 50 000 сум' },
    { identifier: 'Маргарита', imgSrc: "./src/img/menu/pizzaCategory-2.svg", description: 'Томатный соус, сыр моцарелла и базилик', price: 'от 45 000 сум' },
    { identifier: 'Четыре сыра', imgSrc: "./src/img/menu/pizzaCategory-3.svg", description: 'Моцарелла, дор блю, пармезан и чеддер', price: 'от 60 000 сум' },
    { identifier: 'Гавайская', imgSrc: "./src/img/menu/pizzaCategory-4.svg", description: 'Ветчина, ананас и сыр моцарелла', price: 'от 52 000 сум' },
    { identifier: 'Мясная', imgSrc: "./src/img/menu/pizzaCategory-5.svg", description: 'Ветчина, пепперони, бекон и говядина', price: 'от 65 000 сум' },
    { identifier: 'Барбекю с курицей', imgSrc: "./src/img/menu/pizzaCategory-6.svg", description: 'Курица, соус барбекю, красный лук и сыр', price: 'от 62 000 сум' },
    { identifier: 'Вегетарианская', imgSrc: "./src/img/menu/pizzaCategory-7.svg", description: 'Перец, грибы, оливки, лук и кукуруза', price: 'от 48 000 сум' },
    { identifier: 'Диаволо', imgSrc: "./src/img/menu/pizzaCategory-8.svg", description: 'Острая салями, перец халапеньо и чили', price: 'от 58 000 сум' },
    { identifier: 'Морская', imgSrc: "./src/img/menu/pizzaCategory-9.svg", description: 'Креветки, кальмары, сыр и томатный соус', price: 'от 70 000 сум' },
    { identifier: 'Грибная', imgSrc: "./src/img/menu/pizzaCategory-10.svg", description: 'Шампиньоны, сливочный соус и трюфельное масло', price: 'от 55 000 сум' }
  ],
  snacksCategory: [
    { identifier: 'Картошка фри', imgSrc: './src/img/kartoshka-fri.png', description: 'Хрустящая картошка фри прямо из печи', price: '19 000 сум' },
    { identifier: 'Картофель по-деревенски', imgSrc: "./src/img/menu/snacksCategory-2.svg", description: 'Картофельные дольки с паприкой и травами', price: '22 000 сум' },
    { identifier: 'Куриные наггетсы', imgSrc: "./src/img/menu/snacksCategory-3.svg", description: 'Шесть наггетсов в хрустящей панировке', price: '28 000 сум' },
    { identifier: 'Сырные палочки', imgSrc: "./src/img/menu/snacksCategory-4.svg", description: 'Моцарелла в панировке, 6 штук', price: '26 000 сум' },
    { identifier: 'Крылышки BBQ', imgSrc: "./src/img/menu/snacksCategory-5.svg", description: 'Куриные крылья в соусе барбекю, 6 штук', price: '34 000 сум' },
    { identifier: 'Луковые кольца', imgSrc: "./src/img/menu/snacksCategory-6.svg", description: 'Хрустящие кольца лука с соусом', price: '21 000 сум' },
    { identifier: 'Брускетта', imgSrc: "./src/img/menu/snacksCategory-7.svg", description: 'Багет с помидорами, чесноком и базиликом', price: '24 000 сум' },
    { identifier: 'Чесночный хлеб', imgSrc: "./src/img/menu/snacksCategory-8.svg", description: 'Ароматный хлеб с чесночным маслом и сыром', price: '18 000 сум' },
    { identifier: 'Сырная тарелка', imgSrc: "./src/img/menu/snacksCategory-9.svg", description: 'Ассорти сыров, орехи и мед', price: '45 000 сум' },
    { identifier: 'Тортилья с курицей', imgSrc: "./src/img/menu/snacksCategory-10.svg", description: 'Тортилья с курицей, сыром и овощами', price: '32 000 сум' }
  ],
  drinksCategory: [
    { identifier: 'Coca-Cola 0,5 л', imgSrc: './src/img/coca-cola05.png', price: '10 000 сум' },
    { identifier: 'Лимонад лайм-мята 0,5 л', imgSrc: "./src/img/menu/drinksCategory-2.svg", price: '12 000 сум' },
    { identifier: 'Домашний лимонад 0,5 л', imgSrc: "./src/img/menu/drinksCategory-3.svg", price: '14 000 сум' },
    { identifier: 'Морс клюквенный 0,5 л', imgSrc: "./src/img/menu/drinksCategory-4.svg", price: '12 000 сум' },
    { identifier: 'Апельсиновый сок 0,25 л', imgSrc: "./src/img/menu/drinksCategory-5.svg", price: '13 000 сум' },
    { identifier: 'Яблочный сок 0,25 л', imgSrc: "./src/img/menu/drinksCategory-6.svg", price: '13 000 сум' },
    { identifier: 'Вода без газа 0,5 л', imgSrc: "./src/img/menu/drinksCategory-7.svg", price: '6 000 сум' },
    { identifier: 'Вода с газом 0,5 л', imgSrc: "./src/img/menu/drinksCategory-8.svg", price: '6 000 сум' },
    { identifier: 'Айс-ти персик 0,5 л', imgSrc: "./src/img/menu/drinksCategory-9.svg", price: '15 000 сум' },
    { identifier: 'Капучино 250 мл', imgSrc: "./src/img/menu/drinksCategory-10.svg", price: '18 000 сум' }
  ],
  saladsCategory: [
    { identifier: 'Салат "Цезарь"', imgSrc: './src/img/cezar-salad.png', price: '29 000 сум' },
    { identifier: 'Греческий', imgSrc: "./src/img/menu/saladsCategory-2.svg", price: '27 000 сум' },
    { identifier: 'Оливье', imgSrc: "./src/img/menu/saladsCategory-3.svg", price: '24 000 сум' },
    { identifier: 'Капрезе', imgSrc: "./src/img/menu/saladsCategory-4.svg", price: '31 000 сум' },
    { identifier: 'Салат с тунцом', imgSrc: "./src/img/menu/saladsCategory-5.svg", price: '34 000 сум' },
    { identifier: 'Салат с киноа', imgSrc: "./src/img/menu/saladsCategory-6.svg", price: '32 000 сум' },
    { identifier: 'Коул слоу', imgSrc: "./src/img/menu/saladsCategory-7.svg", price: '18 000 сум' },
    { identifier: 'Салат с курицей и авокадо', imgSrc: "./src/img/menu/saladsCategory-8.svg", price: '36 000 сум' },
    { identifier: 'Фреш овощной', imgSrc: "./src/img/menu/saladsCategory-9.svg", price: '22 000 сум' },
    { identifier: 'Салат с креветками', imgSrc: "./src/img/menu/saladsCategory-10.svg", price: '38 000 сум' }
  ],
  dessertsCategory: [
    { identifier: 'Шоколадный чизкейк', imgSrc: './src/img/chocolate-cheesecake.png', price: '24 000 сум' },
    { identifier: 'Тирамису', imgSrc: "./src/img/menu/dessertsCategory-2.svg", price: '26 000 сум' },
    { identifier: 'Ягодный чизкейк', imgSrc: "./src/img/menu/dessertsCategory-3.svg", price: '24 000 сум' },
    { identifier: 'Брауни', imgSrc: "./src/img/menu/dessertsCategory-4.svg", price: '19 000 сум' },
    { identifier: 'Ванильное мороженое', imgSrc: "./src/img/menu/dessertsCategory-5.svg", price: '12 000 сум' },
    { identifier: 'Шарлотка с яблоками', imgSrc: "./src/img/menu/dessertsCategory-6.svg", price: '18 000 сум' },
    { identifier: 'Панна-котта', imgSrc: "./src/img/menu/dessertsCategory-7.svg", price: '22 000 сум' },
    { identifier: 'Чизкейк Нью-Йорк', imgSrc: "./src/img/menu/dessertsCategory-8.svg", price: '25 000 сум' },
    { identifier: 'Медовик', imgSrc: "./src/img/menu/dessertsCategory-9.svg", price: '21 000 сум' },
    { identifier: 'Шоколадный маффин', imgSrc: "./src/img/menu/dessertsCategory-10.svg", price: '14 000 сум' }
  ],
  saucesCategory: [
    { identifier: 'Барбекю соус', imgSrc: './src/img/barbecue-sauce.png', price: '5 000 сум' },
    { identifier: 'Чесночный соус', imgSrc: "./src/img/menu/saucesCategory-2.svg", price: '5 000 сум' },
    { identifier: 'Сырный соус', imgSrc: "./src/img/menu/saucesCategory-3.svg", price: '6 000 сум' },
    { identifier: 'Острый халапеньо', imgSrc: "./src/img/menu/saucesCategory-4.svg", price: '6 000 сум' },
    { identifier: 'Кетчуп', imgSrc: "./src/img/menu/saucesCategory-5.svg", price: '3 000 сум' },
    { identifier: 'Майонез', imgSrc: "./src/img/menu/saucesCategory-6.svg", price: '3 000 сум' },
    { identifier: 'Кисло-сладкий соус', imgSrc: "./src/img/menu/saucesCategory-7.svg", price: '5 000 сум' },
    { identifier: 'Соус ранч', imgSrc: "./src/img/menu/saucesCategory-8.svg", price: '6 000 сум' },
    { identifier: 'Соус тар-тар', imgSrc: "./src/img/menu/saucesCategory-9.svg", price: '5 000 сум' },
    { identifier: 'Томатный соус', imgSrc: "./src/img/menu/saucesCategory-10.svg", price: '4 000 сум' }
  ]
};

// Конец данных меню



// Начало отрисовки карточек

function renderItem(item, id) {
  return `
    <div class="menu-list_item" data-id="${id}" role="button" tabindex="0">
      <div class="menu-list_item-img">
        <img src="${item.imgSrc}" alt="${item.identifier}" loading="lazy">
      </div>
      <div class="menu-list_item-body">
        <div class="menu-list_item-title">${item.identifier}</div>
        ${item.description ? `<div class="menu-list_item-text">${item.description}</div>` : ''}
        <div class="menu-list_item-price">${item.price}</div>
      </div>
    </div>`;
}

Object.entries(menuCategories).forEach(([id, items]) => {
  document.getElementById(id).innerHTML = items.map((item, i) => renderItem(item, `${id}-${i + 1}`)).join('');
});

// Конец отрисовки карточек



// Начало выбора города

const cities = [
  'Ташкент', 'Самарканд', 'Бухара', 'Андижан', 'Фергана',
  'Наманган', 'Нукус', 'Карши', 'Термез', 'Джизак'
];
const CITY_KEY = 'pizzashop-city';
const METHOD_KEY = 'pizzashop-method';

// localStorage может быть недоступен (приватный режим, заблокированные данные сайта)
const storage = {
  get(key, fallback) {
    try { return localStorage.getItem(key) || fallback; } catch (e) { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* выбор просто не запомнится */ }
  }
};

let currentCity = storage.get(CITY_KEY, cities[0]);
if (!cities.includes(currentCity)) currentCity = cities[0];

cityList.innerHTML = cities.map(city => `
  <li class="city-list_item" role="option" data-city="${city}">${city}</li>`
).join('');

function setCityListOpen(open) {
  cityList.classList.toggle('open', open);
  cityBtn.setAttribute('aria-expanded', String(open));
}

function selectCity(city) {
  currentCity = city;
  cityBtnName.textContent = city;
  cityList.querySelectorAll('.city-list_item').forEach(item => {
    item.classList.toggle('active', item.dataset.city === city);
  });
  storage.set(CITY_KEY, city);
  updateDeliveryInfo();
}

cityBtn.addEventListener('click', e => {
  e.stopPropagation();
  setCityListOpen(!cityList.classList.contains('open'));
});

cityList.addEventListener('click', e => {
  const item = e.target.closest('.city-list_item');
  if (!item) return;
  selectCity(item.dataset.city);
  setCityListOpen(false);
});

// Закрываем список при клике мимо и по Escape
document.addEventListener('click', () => setCityListOpen(false));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') setCityListOpen(false);
});

// Конец выбора города



// Начало выбора способа получения

const deliveryTexts = {
  delivery: () => `Доставка по г. ${currentCity}: за 30 минут или пицца бесплатная`,
  pickup: () => `Самовывоз в пиццерии г. ${currentCity}: заказ будет готов за 15 минут`
};

let currentMethod = storage.get(METHOD_KEY, 'delivery');
if (!deliveryTexts[currentMethod]) currentMethod = 'delivery';

function updateDeliveryInfo() {
  deliveryInfo.textContent = deliveryTexts[currentMethod]();
}

function selectMethod(method) {
  currentMethod = method;
  deliveryItems.forEach(item => item.classList.toggle('active', item.dataset.method === method));
  storage.set(METHOD_KEY, method);
  updateDeliveryInfo();
}

deliveryItems.forEach(item => {
  item.addEventListener('click', () => selectMethod(item.dataset.method));
});

selectCity(currentCity);
selectMethod(currentMethod);

// Конец выбора способа получения
