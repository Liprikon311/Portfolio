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



/* Начало подсчёта стажа в «Опыте работы» */
// Склонение: 1 год, 2 года, 5 лет
function plural(n, one, few, many) {
    const mod10 = n % 10, mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
}

// Стаж от месяца начала (data-since="ГГГГ-ММ") до текущего, текущий месяц считается, как на hh.ru
document.querySelectorAll('[data-since]').forEach(el => {
    const [year, month] = el.dataset.since.split('-').map(Number);
    const now = new Date();
    const total = (now.getFullYear() - year) * 12 + (now.getMonth() + 1 - month) + 1;
    if (!(total > 0)) return;
    const years = Math.floor(total / 12), months = total % 12;
    const parts = [];
    if (years) parts.push(`${years} ${plural(years, 'год', 'года', 'лет')}`);
    if (months) parts.push(`${months} ${plural(months, 'месяц', 'месяца', 'месяцев')}`);
    el.textContent = parts.join(' ');
});
/* Конец подсчёта стажа */



/* Начало стрелки-индикатора прокрутки в «Опыте работы» */
const experienceJobs = document.querySelector('.experience-jobs'),
    experienceProgress = document.querySelector('.experience-progress');

function updateExperienceProgress() {
    const max = experienceJobs.scrollHeight - experienceJobs.clientHeight;
    // Стрелка нужна, только если список можно прокрутить
    experienceProgress.classList.toggle('is-active', max > 1);
    const p = max > 1 ? Math.min(experienceJobs.scrollTop / max, 1) : 0;
    experienceProgress.style.setProperty('--p', p.toFixed(4));
    // Затухание только у того края, за которым ещё есть карточки
    experienceJobs.classList.toggle('fade-top', max > 1 && experienceJobs.scrollTop > 1);
    experienceJobs.classList.toggle('fade-bottom', max > 1 && experienceJobs.scrollTop < max - 1);
}

experienceJobs.addEventListener('scroll', updateExperienceProgress, { passive: true });
// Пересчёт при изменении размеров области (окно, поворот экрана) и самих карточек
const experienceResize = new ResizeObserver(updateExperienceProgress);
experienceResize.observe(experienceJobs);
experienceJobs.querySelectorAll('.experience-item').forEach(item => experienceResize.observe(item));
// Карточки добавили или убрали: следим и за новыми
new MutationObserver(() => {
    experienceJobs.querySelectorAll('.experience-item').forEach(item => experienceResize.observe(item));
    updateExperienceProgress();
}).observe(experienceJobs, { childList: true });
updateExperienceProgress();
/* Конец стрелки-индикатора прокрутки */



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
