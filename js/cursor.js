// Круг акцентного цвета, который плавно следует за курсором.
// Общий для главного сайта и всех подсайтов. Цвет берётся из CSS-переменной --cursor-color,
// которую каждый сайт задаёт в своих стилях (и для светлой, и для тёмной темы).
// На сенсорных устройствах (нет мыши) круг не создаётся.
(function () {
    var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    // Время догона в секундах: за это время круг проходит ~63% расстояния до курсора,
    // за 3× это время — 95%. Не зависит от частоты кадров монитора (60, 144 Гц и т. д.)
    var FOLLOW_TIME = 0.035;
    // Ближе этого расстояния (px) круг сразу встаёт точно под курсор
    var SNAP = 0.5;

    // Элементы, над которыми круг увеличивается
    var HOVER_TARGETS = 'a, button, [role="button"], label, summary, select, ' +
        'input:not([type="hidden"]), textarea, [data-cursor-hover]';

    var STYLE = '' +
        '.cursor-dot{position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;' +
        'z-index:2147483647;opacity:0;transition:opacity .2s ease;will-change:transform}' +
        '.cursor-dot.is-visible{opacity:1}' +
        // Страница может временно отключить круг классом на <html> (например, во время заезда в игре)
        'html.cursor-dot-off .cursor-dot{opacity:0}' +
        // Центр круга совпадает с точкой курсора: сдвиг на половину размера (с учётом рамки)
        '.cursor-dot_circle{position:absolute;left:0;top:0;width:35px;height:35px;box-sizing:border-box;' +
        'border:2px solid var(--cursor-color,#00ff00);border-radius:50%;' +
        'background:color-mix(in srgb,var(--cursor-color,#00ff00) 35%,transparent);' +
        'transform:translate(-50%,-50%) scale(1);transition:transform .25s ease}' +
        '.cursor-dot.is-hover .cursor-dot_circle{transform:translate(-50%,-50%) scale(1.6)}' +
        '.cursor-dot.is-down .cursor-dot_circle{transform:translate(-50%,-50%) scale(.8)}' +
        '.cursor-dot.is-hover.is-down .cursor-dot_circle{transform:translate(-50%,-50%) scale(1.3)}';

    var dot = null;
    var x = 0, y = 0;          // где курсор
    var dx = 0, dy = 0;        // где круг
    var frame = 0;
    var lastTime = 0;
    var started = false;

    function render() {
        dot.style.transform = 'translate3d(' + dx + 'px,' + dy + 'px,0)';
    }

    function tick(now) {
        // Шаг считаем по реально прошедшему времени (не больше 0,1 с, если вкладка подвисла)
        var dt = lastTime ? Math.min((now - lastTime) / 1000, 0.1) : 1 / 60;
        lastTime = now;
        var k = 1 - Math.exp(-dt / FOLLOW_TIME);
        dx += (x - dx) * k;
        dy += (y - dy) * k;
        // Когда круг почти догнал курсор, ставим его точно и останавливаем цикл
        if (Math.abs(x - dx) < SNAP && Math.abs(y - dy) < SNAP) {
            dx = x;
            dy = y;
            frame = 0;
            lastTime = 0;
        } else {
            frame = requestAnimationFrame(tick);
        }
        render();
    }

    function onMove(e) {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        x = e.clientX;
        y = e.clientY;
        // Первое движение: ставим круг сразу под курсор, без «прилёта» из угла
        if (!started || reducedMotion.matches) {
            started = true;
            dx = x;
            dy = y;
            render();
        } else if (!frame) {
            frame = requestAnimationFrame(tick);
        }
        dot.classList.add('is-visible');
    }

    function onOver(e) {
        var target = e.target.closest ? e.target.closest(HOVER_TARGETS) : null;
        var disabled = target && (target.disabled || target.getAttribute('aria-disabled') === 'true');
        dot.classList.toggle('is-hover', !!target && !disabled);
    }

    function hide() {
        dot.classList.remove('is-visible', 'is-down');
    }

    function onDown(e) {
        if (e.pointerType === 'mouse') dot.classList.add('is-down');
    }

    function onUp() {
        dot.classList.remove('is-down');
    }

    function onOut(e) {
        // relatedTarget == null: курсор ушёл за пределы окна
        if (!e.relatedTarget) hide();
    }

    function enable() {
        if (dot) return;
        var style = document.createElement('style');
        style.id = 'cursor-dot-style';
        style.textContent = STYLE;
        document.head.appendChild(style);

        dot = document.createElement('div');
        dot.className = 'cursor-dot';
        dot.setAttribute('aria-hidden', 'true');
        dot.innerHTML = '<div class="cursor-dot_circle"></div>';
        document.body.appendChild(dot);

        document.addEventListener('pointermove', onMove, { passive: true });
        document.addEventListener('pointerover', onOver, { passive: true });
        document.addEventListener('pointerdown', onDown, { passive: true });
        document.addEventListener('pointerup', onUp, { passive: true });
        document.addEventListener('pointerout', onOut, { passive: true });
        window.addEventListener('blur', hide);
    }

    function disable() {
        if (!dot) return;
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerover', onOver);
        document.removeEventListener('pointerdown', onDown);
        document.removeEventListener('pointerup', onUp);
        document.removeEventListener('pointerout', onOut);
        window.removeEventListener('blur', hide);
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        lastTime = 0;
        started = false;
        dot.remove();
        dot = null;
        var style = document.getElementById('cursor-dot-style');
        if (style) style.remove();
    }

    function update() {
        if (finePointer.matches) enable();
        else disable();
    }

    // Мышь могут подключить или отключить (планшет с клавиатурой-обложкой)
    if (finePointer.addEventListener) finePointer.addEventListener('change', update);

    if (document.body) update();
    else document.addEventListener('DOMContentLoaded', update);
})();
