// ============================================================
//  Головоломки: пятнашки, огоньки, мемори, сапёр, судоку
//  Общий каркас: таймер, ходы, рекорды, достижения. Каждая головоломка — функция create().
// ============================================================


// ============================================================
//  Утилиты
// ============================================================

const $ = id => document.getElementById(id);
const rand = n => Math.floor(Math.random() * n);
const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = rand(i + 1);
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
}

// Соседи клетки по горизонтали и вертикали на квадратном поле n×n
function orthogonal(i, n) {
    const r = Math.floor(i / n);
    const c = i % n;
    const out = [];
    if (r > 0) out.push(i - n);
    if (r < n - 1) out.push(i + n);
    if (c > 0) out.push(i - 1);
    if (c < n - 1) out.push(i + 1);
    return out;
}

// Выход на главный сайт: запоминаем секцию, которую он должен открыть сразу
document.querySelectorAll('[data-home-section]').forEach(link => {
    link.addEventListener('click', () => {
        try { sessionStorage.setItem('start-section', link.dataset.homeSection); } catch (e) { /* без хранилища откроется главная */ }
    });
});


// ============================================================
//  Пятнашки
// ============================================================

function createFifteen(board, diff, api) {
    const n = diff.size;
    const total = n * n;

    // Перемешивание случайными ходами из собранного положения: так головоломка всегда решаема
    const tiles = Array.from({ length: total }, (_, i) => (i + 1) % total);
    let blank = total - 1;
    let prev = -1;
    const randomMove = () => {
        const options = orthogonal(blank, n).filter(p => p !== prev);
        const p = options[rand(options.length)];
        tiles[blank] = tiles[p];
        tiles[p] = 0;
        prev = blank;
        blank = p;
    };
    for (let s = 0; s < total * 30; s++) randomMove();
    while (isSolved()) randomMove();

    function isSolved() {
        for (let i = 0; i < total - 1; i++) if (tiles[i] !== i + 1) return false;
        return true;
    }

    board.style.setProperty('--n', n);
    const els = new Map();
    for (let v = 1; v < total; v++) {
        const b = el('button', 'tile', String(v));
        b.type = 'button';
        b.addEventListener('click', () => clickTile(v));
        board.appendChild(b);
        els.set(v, b);
    }

    // Плитки стоят абсолютно и сдвигаются transform: так движение анимируется
    function layout() {
        tiles.forEach((v, pos) => {
            if (!v) return;
            const e = els.get(v);
            e.style.transform = `translate(${(pos % n) * 100}%, ${Math.floor(pos / n) * 100}%)`;
            e.classList.toggle('in-place', v === pos + 1);
        });
    }

    // Клик по плитке в одном ряду или столбце с пустой клеткой сдвигает весь отрезок
    function clickTile(v) {
        if (api.finished) return;
        const pos = tiles.indexOf(v);
        const bp = tiles.indexOf(0);
        const r = Math.floor(pos / n);
        const c = pos % n;
        const br = Math.floor(bp / n);
        const bc = bp % n;
        if (r !== br && c !== bc) return;

        const step = r === br ? (c < bc ? -1 : 1) : (r < br ? -n : n);
        let cur = bp;
        let moved = 0;
        while (cur !== pos) {
            const next = cur + step;
            tiles[cur] = tiles[next];
            tiles[next] = 0;
            cur = next;
            moved++;
        }
        api.move(moved);
        layout();
        if (isSolved()) api.win();
    }

    // Стрелки двигают плитку в пустую клетку
    function onKey(e) {
        const bp = tiles.indexOf(0);
        const br = Math.floor(bp / n);
        const bc = bp % n;
        let target = -1;
        if (e.key === 'ArrowUp' && br < n - 1) target = bp + n;
        if (e.key === 'ArrowDown' && br > 0) target = bp - n;
        if (e.key === 'ArrowLeft' && bc < n - 1) target = bp + 1;
        if (e.key === 'ArrowRight' && bc > 0) target = bp - 1;
        if (target >= 0) {
            e.preventDefault();
            clickTile(tiles[target]);
        }
    }

    layout();
    return { onKey };
}


// ============================================================
//  Огоньки (Lights Out)
// ============================================================

function createLights(board, diff, api) {
    const n = diff.size;
    const lit = new Array(n * n).fill(false);

    const toggle = i => {
        lit[i] = !lit[i];
        for (const j of orthogonal(i, n)) lit[j] = !lit[j];
    };
    const allOff = () => lit.every(v => !v);

    // Загадка строится нажатиями на погашенном поле: она всегда решаема,
    // а число нажатий — верхняя граница оптимального решения («пар»)
    let par = 0;
    do {
        lit.fill(false);
        const presses = new Set();
        while (presses.size < diff.scramble) presses.add(rand(n * n));
        presses.forEach(toggle);
        par = presses.size;
    } while (allOff());

    api.setExtra('Пар', par);
    board.style.setProperty('--n', n);

    const cells = lit.map((_, i) => {
        const b = el('button', 'light');
        b.type = 'button';
        b.setAttribute('aria-label', `Клетка ${i + 1}`);
        b.addEventListener('click', () => {
            if (api.finished) return;
            toggle(i);
            api.move();
            render();
            if (allOff()) api.win({ par });
        });
        board.appendChild(b);
        return b;
    });

    function render() {
        cells.forEach((b, i) => b.classList.toggle('on', lit[i]));
    }

    render();
    return {};
}


// ============================================================
//  Мемори
// ============================================================

const MEMORY_SYMBOLS = ['🍎', '🚗', '🎈', '🐱', '🌙', '⚽', '🎸', '🌵', '🍕', '🚀', '🦊', '🎲', '🐙', '🌈', '🍩', '🎧', '🦋', '🍉'];

function createMemory(board, diff, api) {
    const symbols = shuffle([...MEMORY_SYMBOLS]).slice(0, diff.pairs);
    const deck = shuffle([...symbols, ...symbols]);
    board.style.setProperty('--cols', diff.cols);

    let open = [];
    let matched = 0;
    let attempts = 0;
    let lock = false;
    let timer = 0;

    api.setExtra('Промахи', 0);

    const cards = deck.map((sym, i) => {
        const b = el('button', 'card');
        b.type = 'button';
        b.setAttribute('aria-label', 'Карта');
        const inner = el('span', 'card-inner');
        inner.append(el('span', 'card-back'), el('span', 'card-front', sym));
        b.appendChild(inner);
        b.addEventListener('click', () => flip(i));
        board.appendChild(b);
        return b;
    });

    function flip(i) {
        const card = cards[i];
        if (lock || api.finished || card.classList.contains('open')) return;
        api.start();
        card.classList.add('open');
        open.push(i);
        if (open.length < 2) return;

        attempts++;
        api.move();
        const [a, b] = open;
        if (deck[a] === deck[b]) {
            cards[a].classList.add('done');
            cards[b].classList.add('done');
            open = [];
            matched++;
            if (matched === diff.pairs) api.win({ mistakes: attempts - matched });
        } else {
            // Неудачная пара: показываем её и закрываем
            lock = true;
            timer = setTimeout(() => {
                cards[a].classList.remove('open');
                cards[b].classList.remove('open');
                open = [];
                lock = false;
            }, 750);
        }
        api.setExtra('Промахи', attempts - matched);
    }

    return { destroy: () => clearTimeout(timer) };
}


// ============================================================
//  Сапёр
// ============================================================

function createMines(board, diff, api) {
    const { w, h, mines } = diff;
    const total = w * h;
    const isMine = new Array(total).fill(false);
    const count = new Array(total).fill(0);
    const state = new Array(total).fill(0);   // 0 — закрыта, 1 — открыта, 2 — флажок
    let generated = false;
    let opened = 0;
    let flags = 0;
    let flagMode = false;

    board.style.setProperty('--cols', w);
    api.setExtra('Мины', mines);

    // На телефоне правого клика нет: режим флажков переключается кнопкой, а ещё работает долгое нажатие
    const flagBtn = api.addAction('🚩 Флажки', () => {
        flagMode = !flagMode;
        flagBtn.classList.toggle('active', flagMode);
        flagBtn.setAttribute('aria-pressed', String(flagMode));
    });
    flagBtn.setAttribute('aria-pressed', 'false');

    function around(i) {
        const r = Math.floor(i / w);
        const c = i % w;
        const out = [];
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (!dr && !dc) continue;
                const rr = r + dr;
                const cc = c + dc;
                if (rr >= 0 && rr < h && cc >= 0 && cc < w) out.push(rr * w + cc);
            }
        }
        return out;
    }

    // Мины расставляются после первого клика: первая клетка и её соседи всегда пустые
    function generate(safe) {
        const forbidden = new Set([safe, ...around(safe)]);
        const candidates = shuffle([...Array(total).keys()].filter(i => !forbidden.has(i)));
        candidates.slice(0, mines).forEach(i => (isMine[i] = true));
        for (let i = 0; i < total; i++) count[i] = around(i).filter(j => isMine[j]).length;
        generated = true;
    }

    const cells = [];
    for (let i = 0; i < total; i++) {
        const b = el('button', 'mine-cell');
        b.type = 'button';
        let pressTimer = 0;
        let longPressed = false;

        b.addEventListener('click', () => {
            if (longPressed) {
                longPressed = false;
                return;
            }
            primary(i);
        });
        b.addEventListener('contextmenu', e => {
            e.preventDefault();
            toggleFlag(i);
        });
        // Долгое нажатие пальцем ставит флажок
        b.addEventListener('pointerdown', e => {
            if (e.pointerType !== 'touch') return;
            pressTimer = setTimeout(() => {
                longPressed = true;
                toggleFlag(i);
            }, 450);
        });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => b.addEventListener(t, () => clearTimeout(pressTimer)));

        board.appendChild(b);
        cells.push(b);
    }

    function primary(i) {
        if (api.finished) return;
        if (flagMode) return toggleFlag(i);
        if (state[i] === 2) return;
        if (state[i] === 1) return chord(i);
        if (!generated) generate(i);
        api.move();
        reveal(i);
        checkWin();
    }

    function toggleFlag(i) {
        if (api.finished || state[i] === 1) return;
        api.start();
        state[i] = state[i] === 2 ? 0 : 2;
        flags += state[i] === 2 ? 1 : -1;
        api.setExtra('Мины', mines - flags);
        render(i);
    }

    // Открытие с заливкой пустых областей (итеративно, без рекурсии)
    function reveal(start) {
        const stack = [start];
        while (stack.length) {
            const i = stack.pop();
            if (state[i] !== 0) continue;
            state[i] = 1;
            opened++;
            render(i);
            if (isMine[i]) {
                explode(i);
                return;
            }
            if (count[i] === 0) {
                for (const j of around(i)) if (state[j] === 0) stack.push(j);
            }
        }
    }

    // Клик по открытой цифре: если вокруг столько же флажков, открываем остальных соседей
    function chord(i) {
        if (count[i] === 0) return;
        const nb = around(i);
        if (nb.filter(j => state[j] === 2).length !== count[i]) return;
        api.move();
        for (const j of nb) {
            if (state[j] === 0) reveal(j);
            if (api.finished) return;
        }
        checkWin();
    }

    function explode(i) {
        cells[i].classList.add('boom');
        for (let j = 0; j < total; j++) {
            if (isMine[j] && state[j] !== 2) {
                state[j] = 1;
                render(j);
            }
            if (!isMine[j] && state[j] === 2) cells[j].classList.add('wrong-flag');
        }
        api.lose();
    }

    function checkWin() {
        if (api.finished || opened !== total - mines) return;
        // Победа: все мины помечаются флажками
        for (let j = 0; j < total; j++) {
            if (isMine[j]) {
                state[j] = 2;
                render(j);
            }
        }
        api.setExtra('Мины', 0);
        api.win();
    }

    function render(i) {
        const b = cells[i];
        b.className = 'mine-cell';
        b.textContent = '';
        if (state[i] === 2) {
            b.classList.add('flag');
            b.textContent = '🚩';
        } else if (state[i] === 1) {
            b.classList.add('open');
            if (isMine[i]) {
                b.classList.add('mine');
                b.textContent = '💣';
            } else if (count[i]) {
                b.textContent = String(count[i]);
                b.dataset.n = count[i];
            }
        }
    }

    return {};
}


// ============================================================
//  Судоку: генерация с единственным решением
// ============================================================

const boxOf = i => Math.floor(Math.floor(i / 9) / 3) * 3 + Math.floor((i % 9) / 3);

function popcount(x) {
    let c = 0;
    while (x) {
        x &= x - 1;
        c++;
    }
    return c;
}

// Подсчет решений до limit: битовые маски и выбор клетки с наименьшим числом вариантов
function countSolutions(grid, limit) {
    const g = grid.slice();
    const rows = new Array(9).fill(0);
    const cols = new Array(9).fill(0);
    const boxes = new Array(9).fill(0);
    for (let i = 0; i < 81; i++) {
        if (!g[i]) continue;
        const bit = 1 << g[i];
        rows[Math.floor(i / 9)] |= bit;
        cols[i % 9] |= bit;
        boxes[boxOf(i)] |= bit;
    }

    let found = 0;
    function search() {
        let best = -1;
        let bestMask = 0;
        let bestCount = 10;
        for (let i = 0; i < 81; i++) {
            if (g[i]) continue;
            const mask = ~(rows[Math.floor(i / 9)] | cols[i % 9] | boxes[boxOf(i)]) & 0x3fe;
            const c = popcount(mask);
            if (c < bestCount) {
                best = i;
                bestMask = mask;
                bestCount = c;
                if (c === 0) return;   // тупик: в клетку ничего нельзя поставить
            }
        }
        if (best === -1) {
            found++;
            return;
        }
        const r = Math.floor(best / 9);
        const c = best % 9;
        const b = boxOf(best);
        for (let d = 1; d <= 9; d++) {
            const bit = 1 << d;
            if (!(bestMask & bit)) continue;
            g[best] = d;
            rows[r] |= bit;
            cols[c] |= bit;
            boxes[b] |= bit;
            search();
            rows[r] &= ~bit;
            cols[c] &= ~bit;
            boxes[b] &= ~bit;
            g[best] = 0;
            if (found >= limit) return;
        }
    }
    search();
    return found;
}

// Полностью заполненная сетка случайным перебором
function fullSudoku() {
    const g = new Array(81).fill(0);
    const canPlace = (i, d) => {
        const r = Math.floor(i / 9);
        const c = i % 9;
        const b = boxOf(i);
        for (let k = 0; k < 81; k++) {
            if (g[k] !== d) continue;
            if (Math.floor(k / 9) === r || k % 9 === c || boxOf(k) === b) return false;
        }
        return true;
    };
    const fill = i => {
        if (i === 81) return true;
        for (const d of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
            if (!canPlace(i, d)) continue;
            g[i] = d;
            if (fill(i + 1)) return true;
            g[i] = 0;
        }
        return false;
    };
    fill(0);
    return g;
}

// Убираем цифры, пока решение остаётся единственным и подсказок больше нужного числа
function makeSudoku(solution, clues) {
    const g = solution.slice();
    let filled = 81;
    for (const i of shuffle([...Array(81).keys()])) {
        if (filled <= clues) break;
        const backup = g[i];
        g[i] = 0;
        if (countSolutions(g, 2) === 1) filled--;
        else g[i] = backup;
    }
    return g;
}

function createSudoku(board, diff, api) {
    const solution = fullSudoku();
    const puzzle = makeSudoku(solution, diff.clues);
    const values = puzzle.slice();
    const given = puzzle.map(v => v !== 0);
    let selected = -1;
    let mistakes = 0;

    api.setExtra('Ошибки', 0);

    const grid = el('div', 'sudoku-grid');
    const cells = [];
    for (let i = 0; i < 81; i++) {
        const b = el('button', 'sudoku-cell');
        b.type = 'button';
        const r = Math.floor(i / 9);
        const c = i % 9;
        if (c === 2 || c === 5) b.classList.add('edge-right');
        if (r === 2 || r === 5) b.classList.add('edge-bottom');
        b.addEventListener('click', () => select(i));
        grid.appendChild(b);
        cells.push(b);
    }

    // Цифровая панель: удобнее на телефоне, клавиатура тоже работает
    const pad = el('div', 'sudoku-pad');
    const padButtons = [];
    for (let d = 1; d <= 9; d++) {
        const b = el('button', 'pad-btn', String(d));
        b.type = 'button';
        b.addEventListener('click', () => setValue(d));
        pad.appendChild(b);
        padButtons.push(b);
    }
    const erase = el('button', 'pad-btn pad-btn_erase', '⌫');
    erase.type = 'button';
    erase.setAttribute('aria-label', 'Стереть');
    erase.addEventListener('click', () => setValue(0));
    pad.appendChild(erase);

    board.append(grid, pad);

    function select(i) {
        if (api.finished) return;
        selected = i;
        render();
    }

    function setValue(d) {
        if (api.finished || selected < 0 || given[selected]) return;
        if (values[selected] === d) return;
        values[selected] = d;
        if (d) {
            api.move();
            if (d !== solution[selected]) {
                mistakes++;
                api.setExtra('Ошибки', mistakes);
            }
        }
        render();
        if (values.every((v, i) => v === solution[i])) api.win({ mistakes });
    }

    function render() {
        const selValue = selected >= 0 ? values[selected] : 0;
        const sr = Math.floor(selected / 9);
        const sc = selected % 9;
        const sb = selected >= 0 ? boxOf(selected) : -1;
        cells.forEach((b, i) => {
            const v = values[i];
            b.textContent = v ? String(v) : '';
            b.classList.toggle('given', given[i]);
            b.classList.toggle('selected', i === selected);
            b.classList.toggle('peer', selected >= 0 && i !== selected &&
                (Math.floor(i / 9) === sr || i % 9 === sc || boxOf(i) === sb));
            b.classList.toggle('same', Boolean(selValue) && v === selValue && i !== selected);
            b.classList.toggle('wrong', Boolean(v) && !given[i] && v !== solution[i]);
        });
        // Цифра, которая уже правильно стоит 9 раз, на панели гаснет
        padButtons.forEach((b, k) => {
            const d = k + 1;
            const done = values.filter((v, i) => v === d && v === solution[i]).length === 9;
            b.disabled = done;
        });
    }

    function onKey(e) {
        if (/^[1-9]$/.test(e.key)) {
            setValue(Number(e.key));
        } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
            setValue(0);
        } else if (e.key.startsWith('Arrow')) {
            e.preventDefault();
            if (selected < 0) {
                select(0);
                return;
            }
            const r = Math.floor(selected / 9);
            const c = selected % 9;
            if (e.key === 'ArrowUp') select(((r + 8) % 9) * 9 + c);
            if (e.key === 'ArrowDown') select(((r + 1) % 9) * 9 + c);
            if (e.key === 'ArrowLeft') select(r * 9 + (c + 8) % 9);
            if (e.key === 'ArrowRight') select(r * 9 + (c + 1) % 9);
        }
    }

    render();
    return { onKey };
}


// ============================================================
//  Описание головоломок
// ============================================================

const PUZZLES = {
    fifteen: {
        title: 'Пятнашки',
        icon: '🔢',
        desc: 'Расставьте плитки по порядку, сдвигая их в пустую клетку.',
        hint: 'Расставьте числа по порядку. Клик по плитке в ряду с пустой клеткой сдвигает весь ряд. Работают стрелки.',
        diffs: [
            { id: '3', label: '3×3', size: 3 },
            { id: '4', label: '4×4', size: 4 },
            { id: '5', label: '5×5', size: 5 }
        ],
        create: createFifteen
    },
    lights: {
        title: 'Огоньки',
        icon: '💡',
        desc: 'Погасите все огни: каждое нажатие переключает клетку и её соседей.',
        hint: 'Нажатие переключает клетку и соседей сверху, снизу, слева и справа. «Пар» — сколько нажатий хватит наверняка.',
        diffs: [
            { id: 'easy', label: 'Лёгкий', size: 4, scramble: 5 },
            { id: 'medium', label: 'Средний', size: 5, scramble: 9 },
            { id: 'hard', label: 'Сложный', size: 6, scramble: 14 }
        ],
        create: createLights
    },
    memory: {
        title: 'Мемори',
        icon: '🧠',
        desc: 'Найдите все пары одинаковых карт за наименьшее число попыток.',
        hint: 'Открывайте по две карты. Совпавшие остаются открытыми.',
        diffs: [
            { id: 'easy', label: 'Лёгкий', pairs: 6, cols: 4 },
            { id: 'medium', label: 'Средний', pairs: 8, cols: 4 },
            { id: 'hard', label: 'Сложный', pairs: 12, cols: 6 }
        ],
        create: createMemory
    },
    mines: {
        title: 'Сапёр',
        icon: '💣',
        desc: 'Откройте все безопасные клетки, не задев ни одной мины.',
        hint: 'Цифра — сколько мин вокруг. Флажок: правый клик, долгое нажатие или режим «Флажки». Клик по цифре с нужным числом флажков открывает соседей.',
        diffs: [
            { id: 'easy', label: 'Лёгкий', w: 9, h: 9, mines: 10 },
            { id: 'medium', label: 'Средний', w: 12, h: 12, mines: 22 },
            { id: 'hard', label: 'Сложный', w: 16, h: 16, mines: 40 }
        ],
        create: createMines
    },
    sudoku: {
        title: 'Судоку',
        icon: '🧮',
        desc: 'Заполните сетку цифрами без повторов в строках, столбцах и квадратах.',
        hint: 'Выберите клетку и цифру на панели или на клавиатуре. Стрелки двигают выделение, Backspace стирает.',
        diffs: [
            { id: 'easy', label: 'Лёгкий', clues: 40 },
            { id: 'medium', label: 'Средний', clues: 32 },
            { id: 'hard', label: 'Сложный', clues: 26 }
        ],
        create: createSudoku
    }
};

const PUZZLE_IDS = Object.keys(PUZZLES);


// ============================================================
//  Прогресс: победы, рекорды, достижения (localStorage)
// ============================================================

const STORE_KEY = 'puzzles-progress';

function emptyProgress() {
    return { unlocked: {}, wins: {}, best: {}, booms: 0, lastDiff: {} };
}

// Загрузка с проверкой: только известные ключи и корректные значения
function loadProgress() {
    let saved = {};
    try {
        saved = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {};
    } catch (e) {
        saved = {};
    }
    const p = emptyProgress();
    const num = v => typeof v === 'number' && isFinite(v) && v >= 0;

    if (saved.unlocked && typeof saved.unlocked === 'object') {
        for (const [id, ts] of Object.entries(saved.unlocked)) if (num(ts)) p.unlocked[id] = ts;
    }
    for (const type of PUZZLE_IDS) {
        if (saved.wins && num(saved.wins[type])) p.wins[type] = saved.wins[type];
        const last = saved.lastDiff && saved.lastDiff[type];
        if (PUZZLES[type].diffs.some(d => d.id === last)) p.lastDiff[type] = last;
        for (const d of PUZZLES[type].diffs) {
            const b = saved.best && saved.best[`${type}:${d.id}`];
            if (b && num(b.time) && num(b.moves)) p.best[`${type}:${d.id}`] = { time: b.time, moves: b.moves };
        }
    }
    if (num(saved.booms)) p.booms = saved.booms;
    return p;
}

let progress = loadProgress();

function saveProgress() {
    try {
        localStorage.setItem(STORE_KEY, JSON.stringify(progress));
    } catch (e) {
        // хранилище недоступно: прогресс не сохранится
    }
}

const totalWins = p => PUZZLE_IDS.reduce((s, t) => s + (p.wins[t] || 0), 0);
const isWin = (ev, type, diff) => ev.kind === 'win' && ev.type === type && (!diff || ev.diff === diff);

// test(ev, p): ev — событие (победа или подрыв), p — прогресс. progress(p) — для полосы на экране достижений.
const ACHIEVEMENTS = [
    { id: 'first_win', icon: '🎉', title: 'Первая победа', desc: 'Решите любую головоломку',
        test: (ev, p) => totalWins(p) >= 1, progress: p => [totalWins(p), 1] },
    { id: 'wins10', icon: '🥉', title: 'Втянулся', desc: 'Одержите 10 побед',
        test: (ev, p) => totalWins(p) >= 10, progress: p => [totalWins(p), 10] },
    { id: 'wins50', icon: '🥇', title: 'Мастер головоломок', desc: 'Одержите 50 побед',
        test: (ev, p) => totalWins(p) >= 50, progress: p => [totalWins(p), 50] },
    { id: 'all_types', icon: '🧩', title: 'Эрудит', desc: 'Решите головоломку каждого вида',
        test: (ev, p) => PUZZLE_IDS.every(t => p.wins[t] > 0),
        progress: p => [PUZZLE_IDS.filter(t => p.wins[t] > 0).length, PUZZLE_IDS.length] },

    { id: 'fifteen4', icon: '🔢', title: 'Классика', desc: 'Соберите пятнашки 4×4', test: ev => isWin(ev, 'fifteen', '4') },
    { id: 'fifteen5', icon: '🧱', title: 'Большие пятнашки', desc: 'Соберите пятнашки 5×5', test: ev => isWin(ev, 'fifteen', '5') },
    { id: 'fifteen_fast', icon: '⏱️', title: 'Быстрые пальцы', desc: 'Соберите пятнашки 4×4 быстрее 2 минут',
        test: ev => isWin(ev, 'fifteen', '4') && ev.time < 120 },

    { id: 'lights_win', icon: '💡', title: 'Да будет тьма', desc: 'Погасите все огоньки', test: ev => isWin(ev, 'lights') },
    { id: 'lights_par', icon: '🎯', title: 'Точный расчёт', desc: 'Решите «Огоньки» не больше чем за «пар» нажатий',
        test: ev => isWin(ev, 'lights') && ev.moves <= ev.par },
    { id: 'lights_hard', icon: '🔌', title: 'Электрик', desc: 'Решите «Огоньки» на сложном уровне', test: ev => isWin(ev, 'lights', 'hard') },

    { id: 'memory_win', icon: '🧠', title: 'Хорошая память', desc: 'Найдите все пары в «Мемори»', test: ev => isWin(ev, 'memory') },
    { id: 'memory_sharp', icon: '📸', title: 'Фотопамять', desc: 'Средний или сложный «Мемори» не больше чем с 4 промахами',
        test: ev => isWin(ev, 'memory') && ev.diff !== 'easy' && ev.mistakes <= 4 },

    { id: 'mines_win', icon: '🚩', title: 'Сапёр', desc: 'Разминируйте поле', test: ev => isWin(ev, 'mines') },
    { id: 'mines_hard', icon: '💣', title: 'Минное поле', desc: 'Пройдите сложного сапёра', test: ev => isWin(ev, 'mines', 'hard') },
    { id: 'mines_fast', icon: '⚡', title: 'Минёр-спринтер', desc: 'Пройдите среднего сапёра быстрее 2 минут',
        test: ev => isWin(ev, 'mines', 'medium') && ev.time < 120 },
    { id: 'mines_boom', icon: '💥', title: 'Бум!', desc: 'Подорвитесь на мине. Бывает со всеми', test: ev => ev.kind === 'boom' },

    { id: 'sudoku_win', icon: '🧮', title: 'Судоку', desc: 'Решите судоку', test: ev => isWin(ev, 'sudoku') },
    { id: 'sudoku_hard', icon: '🎓', title: 'Гроссмейстер', desc: 'Решите сложное судоку', test: ev => isWin(ev, 'sudoku', 'hard') },
    { id: 'sudoku_clean', icon: '✨', title: 'Без единой ошибки', desc: 'Решите судоку, ни разу не ошибившись',
        test: ev => isWin(ev, 'sudoku') && ev.mistakes === 0 }
];

function checkAchievements(ev) {
    for (const def of ACHIEVEMENTS) {
        if (!progress.unlocked[def.id] && def.test(ev, progress)) {
            progress.unlocked[def.id] = Date.now();
            showToast(def);
            playChime();
        }
    }
    saveProgress();
    updateAchCount();
}


// ============================================================
//  Уведомления и звук получения достижения
// ============================================================

function showToast(def) {
    const t = el('div', 'toast');
    t.innerHTML = `<span class="toast-icon">${def.icon}</span>` +
        `<span class="toast-text"><b>Достижение получено</b><span>${def.title}</span></span>`;
    $('toasts').appendChild(t);
    setTimeout(() => t.classList.add('out'), 4200);
    setTimeout(() => t.remove(), 4800);
}

// Аудиоконтекст создается только по действию пользователя (политика браузеров)
let audioCtx = null;
function playChime() {
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const t = audioCtx.currentTime;
        [[660, 0], [990, 0.12]].forEach(([freq, delay]) => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.0001, t + delay);
            gain.gain.exponentialRampToValueAtTime(0.2, t + delay + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + delay + 0.35);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(t + delay);
            osc.stop(t + delay + 0.4);
        });
    } catch (e) {
        // звук недоступен — не страшно
    }
}


// ============================================================
//  Каркас игры: таймер, ходы, итог
// ============================================================

let current = null;   // { type, diff, controller }
const shell = { moves: 0, startedAt: 0, elapsed: 0, running: false, finished: false, timerId: 0 };

function resetShell() {
    clearInterval(shell.timerId);
    Object.assign(shell, { moves: 0, startedAt: 0, elapsed: 0, running: false, finished: false, timerId: 0 });
    $('stat-time').textContent = '0:00';
    $('stat-moves').textContent = '0';
}

function startTimer() {
    shell.running = true;
    shell.startedAt = performance.now();
    shell.timerId = setInterval(() => {
        shell.elapsed = (performance.now() - shell.startedAt) / 1000;
        $('stat-time').textContent = fmtTime(shell.elapsed);
    }, 250);
}

function stopTimer() {
    if (shell.running) shell.elapsed = (performance.now() - shell.startedAt) / 1000;
    clearInterval(shell.timerId);
    shell.running = false;
    $('stat-time').textContent = fmtTime(shell.elapsed);
}

// Интерфейс, который получает каждая головоломка
const api = {
    get finished() {
        return shell.finished;
    },
    // Ход: запускает таймер при первом действии
    move(n = 1) {
        if (shell.finished) return;
        if (!shell.running) startTimer();
        shell.moves += n;
        $('stat-moves').textContent = String(shell.moves);
    },
    start() {
        if (!shell.running && !shell.finished) startTimer();
    },
    // Дополнительный показатель: промахи, ошибки, мины, пар
    setExtra(label, value) {
        $('stat-extra').classList.remove('hidden');
        $('stat-extra-label').textContent = label;
        $('stat-extra-value').textContent = String(value);
    },
    addAction(label, onClick) {
        const b = el('button', 'btn btn-ghost', label);
        b.type = 'button';
        b.addEventListener('click', onClick);
        $('game-actions').appendChild(b);
        return b;
    },
    win(details = {}) {
        finish(true, details);
    },
    lose() {
        finish(false, {});
    }
};

function startPuzzle(type, diffId) {
    const def = PUZZLES[type];
    const diff = def.diffs.find(d => d.id === diffId) || def.diffs[0];
    if (current && current.controller && current.controller.destroy) current.controller.destroy();

    progress.lastDiff[type] = diff.id;
    saveProgress();
    resetShell();

    $('game-title').textContent = def.title;
    $('game-hint').textContent = def.hint;
    $('game-actions').innerHTML = '';
    $('stat-extra').classList.add('hidden');
    renderDiffs(type, diff.id);

    const board = $('board');
    board.innerHTML = '';
    board.className = `board board_${type}`;
    board.removeAttribute('style');

    current = { type, diff, controller: null };
    current.controller = def.create(board, diff, api) || {};
    showView('game');
}

function finish(won, details) {
    if (shell.finished) return;
    shell.finished = true;
    stopTimer();
    const { type, diff } = current;
    const time = Math.round(shell.elapsed * 10) / 10;
    const moves = shell.moves;

    if (!won) {
        progress.booms++;
        checkAchievements({ kind: 'boom', type, diff: diff.id });
        setTimeout(() => showResult(false, { time, moves }), 600);
        return;
    }

    // Рекорды по времени и ходам для каждой сложности отдельно
    const key = `${type}:${diff.id}`;
    const prev = progress.best[key];
    const record = !prev || time < prev.time || moves < prev.moves;
    progress.best[key] = prev
        ? { time: Math.min(prev.time, time), moves: Math.min(prev.moves, moves) }
        : { time, moves };
    progress.wins[type] = (progress.wins[type] || 0) + 1;

    checkAchievements({ kind: 'win', type, diff: diff.id, time, moves, ...details });
    setTimeout(() => showResult(true, { time, moves, record, ...details }), 400);
}

function showResult(won, r) {
    $('result-icon').textContent = won ? '🎉' : '💥';
    $('result-title').textContent = won ? 'Решено!' : 'Подрыв!';
    $('result-badge').classList.toggle('hidden', !(won && r.record));

    const rows = [['Время', fmtTime(r.time)], ['Ходы', String(r.moves)]];
    if (r.mistakes != null) rows.push([current.type === 'memory' ? 'Промахи' : 'Ошибки', String(r.mistakes)]);
    if (r.par != null) rows.push(['Пар', String(r.par)]);
    const best = progress.best[`${current.type}:${current.diff.id}`];
    if (best) rows.push(['Рекорд', `${fmtTime(best.time)} · ${best.moves} ход.`]);

    $('result-stats').innerHTML = rows.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
    $('result-again').textContent = won ? 'Ещё раз' : 'Попробовать снова';
    openModal('result');
}


// ============================================================
//  Экраны: хаб, игра, окна
// ============================================================

function showView(name) {
    $('hub').classList.toggle('hidden', name !== 'hub');
    $('game').classList.toggle('hidden', name !== 'game');
    if (name === 'hub') {
        if (current && current.controller && current.controller.destroy) current.controller.destroy();
        resetShell();
        current = null;
        renderHub();
    }
    window.scrollTo(0, 0);
}

function renderHub() {
    $('hub-grid').innerHTML = PUZZLE_IDS.map(type => {
        const def = PUZZLES[type];
        const diffId = progress.lastDiff[type] || def.diffs[0].id;
        const best = progress.best[`${type}:${diffId}`];
        const diffLabel = def.diffs.find(d => d.id === diffId).label;
        return `
        <button type="button" class="hub-card" data-type="${type}">
            <span class="hub-card_icon" aria-hidden="true">${def.icon}</span>
            <span class="hub-card_title">${def.title}</span>
            <span class="hub-card_desc">${def.desc}</span>
            <span class="hub-card_meta">
                <span>Побед: <b>${progress.wins[type] || 0}</b></span>
                <span>${best ? `Рекорд (${diffLabel}): <b>${fmtTime(best.time)}</b>` : 'Рекорда пока нет'}</span>
            </span>
        </button>`;
    }).join('');

    $('hub-grid').querySelectorAll('.hub-card').forEach(card => {
        card.addEventListener('click', () => {
            const type = card.dataset.type;
            startPuzzle(type, progress.lastDiff[type]);
        });
    });
}

function renderDiffs(type, activeId) {
    const box = $('diff');
    box.innerHTML = '';
    for (const d of PUZZLES[type].diffs) {
        const b = el('button', 'segmented-item', d.label);
        b.type = 'button';
        b.classList.toggle('active', d.id === activeId);
        b.setAttribute('aria-pressed', String(d.id === activeId));
        b.addEventListener('click', () => startPuzzle(type, d.id));
        box.appendChild(b);
    }
}

function openModal(id) {
    $(id).classList.remove('hidden');
    const focusable = $(id).querySelector('button');
    if (focusable) focusable.focus();
}

function closeModal(id) {
    $(id).classList.add('hidden');
}

function updateAchCount() {
    const done = ACHIEVEMENTS.filter(a => progress.unlocked[a.id]).length;
    $('ach-count').textContent = `${done}/${ACHIEVEMENTS.length}`;
}

function renderAchievements() {
    const done = ACHIEVEMENTS.filter(a => progress.unlocked[a.id]).length;
    $('ach-summary').textContent = `Открыто ${done} из ${ACHIEVEMENTS.length}`;
    $('ach-list').innerHTML = ACHIEVEMENTS.map(a => {
        const unlocked = Boolean(progress.unlocked[a.id]);
        let bar = '';
        if (a.progress && !unlocked) {
            const [v, max] = a.progress(progress);
            const pct = Math.min(100, Math.round((v / max) * 100));
            bar = `<div class="ach-progress"><div class="ach-bar"><i style="width:${pct}%"></i></div><span>${Math.min(v, max)} / ${max}</span></div>`;
        }
        return `
        <div class="ach-card${unlocked ? ' unlocked' : ''}">
            <div class="ach-icon">${a.icon}</div>
            <div class="ach-info">
                <div class="ach-title">${a.title}</div>
                <div class="ach-desc">${a.desc}</div>
                ${unlocked ? '<div class="ach-done">Получено</div>' : bar}
            </div>
        </div>`;
    }).join('');
}


// ============================================================
//  Кнопки и клавиатура
// ============================================================

$('to-hub').addEventListener('click', () => showView('hub'));
$('restart').addEventListener('click', () => current && startPuzzle(current.type, current.diff.id));
$('result-again').addEventListener('click', () => {
    closeModal('result');
    startPuzzle(current.type, current.diff.id);
});
$('result-hub').addEventListener('click', () => {
    closeModal('result');
    showView('hub');
});

$('ach-btn').addEventListener('click', () => {
    renderAchievements();
    openModal('ach');
});
$('ach-close').addEventListener('click', () => closeModal('ach'));
$('ach-reset').addEventListener('click', () => {
    if (!window.confirm('Сбросить все достижения, победы и рекорды?')) return;
    progress = emptyProgress();
    saveProgress();
    renderAchievements();
    updateAchCount();
    if (!$('hub').classList.contains('hidden')) renderHub();
});

// Клик по затемнению закрывает окно
['result', 'ach'].forEach(id => {
    $(id).addEventListener('click', e => {
        if (e.target === $(id)) closeModal(id);
    });
});

document.addEventListener('keydown', e => {
    // Escape закрывает открытое окно
    if (e.key === 'Escape') {
        ['ach', 'result'].forEach(id => {
            if (!$(id).classList.contains('hidden')) closeModal(id);
        });
        return;
    }
    const modalOpen = !$('ach').classList.contains('hidden') || !$('result').classList.contains('hidden');
    if (!modalOpen && current && current.controller.onKey) current.controller.onKey(e);
});

renderHub();
updateAchCount();
