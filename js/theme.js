// Общее переключение светлой и тёмной темы для главного сайта и всех подсайтов.
// Подключается в <head> обычным скриптом, чтобы тема применилась до первой отрисовки.
// Выбор хранится в localStorage под одним ключом: тема общая для всех сайтов домена.
(function () {
    var KEY = 'site-theme';

    function read() {
        try {
            return localStorage.getItem(KEY);
        } catch (e) {
            return null;
        }
    }

    function write(value) {
        try {
            localStorage.setItem(KEY, value);
        } catch (e) {
            // хранилище недоступно: тема просто не запомнится
        }
    }

    function current() {
        return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
    }

    // Подписи на кнопках показывают, на какую тему переключимся
    function updateButtons() {
        var next = current() === 'dark' ? 'light' : 'dark';
        var label = next === 'light' ? 'Светлая тема' : 'Тёмная тема';
        document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
            btn.setAttribute('aria-label', 'Переключить на: ' + label.toLowerCase());
            btn.setAttribute('title', label);
            // Подпись лежит внутри кнопки или рядом с ней (в навбаре это подсказка в соседнем блоке)
            var text = btn.querySelector('.theme-toggle_text') ||
                (btn.parentElement && btn.parentElement.querySelector('.theme-toggle_text'));
            if (text) text.textContent = label;
            btn.dataset.next = next;
        });
    }

    function apply(theme) {
        document.documentElement.dataset.theme = theme;
        updateButtons();
    }

    // По умолчанию тёмная тема: это исходный дизайн сайтов
    document.documentElement.dataset.theme = read() === 'light' ? 'light' : 'dark';

    document.addEventListener('DOMContentLoaded', function () {
        updateButtons();
        document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var theme = current() === 'dark' ? 'light' : 'dark';
                write(theme);
                apply(theme);
            });
        });
    });

    // Если тему сменили в другой вкладке или на другом сайте, подхватываем её
    window.addEventListener('storage', function (e) {
        if (e.key === KEY) apply(e.newValue === 'light' ? 'light' : 'dark');
    });
})();
