const burger = document.querySelector('.burger'),
    navbar = document.querySelector('.navbar'),
    overlay = document.querySelector('.overlay'),
    navLinks = document.querySelectorAll('.navbar-link'),
    sections = document.querySelectorAll('section');


/* Начало скриптов бургер-меню */
function setMenu(open) {
    burger.classList.toggle('active', open);
    navbar.classList.toggle('active', open);
    overlay.classList.toggle('active', open);
    document.body.classList.toggle('lock', open);
}

burger.addEventListener('click', () => {
    setMenu(!navbar.classList.contains('active'));
});

overlay.addEventListener('click', () => setMenu(false));
/* Конец скриптов бургер-меню */



/* Начало скриптов переключения секций */
function showSection(id) {
    sections.forEach(section => section.classList.toggle('visible', section.id === id));
    navLinks.forEach(link => link.classList.toggle('active', link.getAttribute('href') === `#${id}`));
    setMenu(false);
}

// Все ссылки-якоря переключают секции, страница не прокручивается и хэш в URL не появляется
document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', e => {
        e.preventDefault();
        showSection(link.getAttribute('href').slice(1));
    });
});
/* Конец скриптов переключения секций */



/* Начало скриптов карусели проектов (на телефонах) */
const projectsList = document.querySelector('.projects-list'),
    projectsItems = document.querySelectorAll('.projects-item'),
    projectsDots = document.querySelector('.projects-dots');

projectsItems.forEach((item, index) => {
    const dot = document.createElement('button');
    dot.className = 'projects-dot';
    dot.setAttribute('aria-label', `Проект ${index + 1}`);
    dot.addEventListener('click', () => {
        item.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    });
    projectsDots.appendChild(dot);
});

// Точка подсвечивается для карточки, ближайшей к центру списка
projectsList.addEventListener('scroll', () => {
    const listRect = projectsList.getBoundingClientRect();
    const listCenter = listRect.left + listRect.width / 2;
    let nearest = 0;
    let minDistance = Infinity;

    projectsItems.forEach((item, index) => {
        const rect = item.getBoundingClientRect();
        const distance = Math.abs(rect.left + rect.width / 2 - listCenter);
        if (distance < minDistance) {
            minDistance = distance;
            nearest = index;
        }
    });

    projectsDots.querySelectorAll('.projects-dot').forEach((dot, index) => {
        dot.classList.toggle('active', index === nearest);
    });
});

projectsDots.querySelector('.projects-dot').classList.add('active');
/* Конец скриптов карусели проектов */



/* Начало открытия секции после выхода с дочернего сайта */
const startSection = document.documentElement.dataset.start;
if (startSection && document.getElementById(startSection)?.tagName === "SECTION") {
    showSection(startSection);
}
// Снимаем стартовый атрибут после отрисовки: дальше переходы снова работают
requestAnimationFrame(() => requestAnimationFrame(() => delete document.documentElement.dataset.start));
/* Конец открытия секции после выхода с дочернего сайта */

/* Убираем index.html из адреса, если страницу открыли напрямую по этому имени */
if (/\/index\.html$/.test(window.location.pathname)) {
    history.replaceState(null, '', window.location.pathname.replace(/index\.html$/, '') + window.location.search + window.location.hash);
}
