// ============================================================
//  Городской дрифт: top-down аркада на Three.js и cannon-es
//  Без сборщиков: модули подключаются из CDN через importmap (см. index.html).
//  Запускать через http-сервер (ES-модули не работают с file://).
// ============================================================

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as CANNON from 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js';


// ============================================================
//  Константы мира
// ============================================================

const CHUNK = 100;            // размер чанка, м
const ROAD_W = 14;            // ширина дороги, м
const ROAD_STEP = 2;          // дорога на каждом втором чанке: перекрестки каждые 200 м
const CROSS = CHUNK * ROAD_STEP;
const SIDEWALK_X = 8.75;      // центр тротуара от оси дороги, м
const SIDEWALK_W = 3.5;       // ширина тротуара, м
const MARGIN = 12;            // отступ застройки от края чанка, м
const LANE = 3.5;             // смещение полосы трафика от оси дороги, м
const TURN_LEN = 12;          // на какую длину выходит машина на новую дорогу после поворота, м
const PHYS_DT = 1 / 60;       // фиксированный шаг физики
const CAR_Y = 0.6;            // высота центра коллайдера машины
const SKID_MAX = 900;         // сколько следов от шин помним одновременно
const SKID_LIFE = 7;          // сколько секунд живет след
const COARSE = window.matchMedia('(pointer: coarse)').matches;   // телефон/планшет

// Характеристики автомобилей. stats — для отображения в гараже (0–10).
const CARS = {
    sport: {
        name: 'Спорткар',
        desc: 'Самый быстрый и резкий, легко уходит в занос',
        maxSpeed: 42, accel: 15, brake: 26, turn: 2.9, grip: 2.0,
        body: { w: 2.0, h: 0.5, l: 4.2, y: 0.5 },
        cabin: { w: 1.6, h: 0.45, l: 1.9, y: 0.95, z: -0.3 },
        wheelR: 0.42, wheelW: 0.4, wheelZ: 1.3, features: ['spoiler'],
        stats: { speed: 9, accel: 9, handling: 9 },
        defaultColor: '#e53935'
    },
    suv: {
        name: 'Внедорожник',
        desc: 'Тяжелый и устойчивый, держит дорогу, но медленнее',
        maxSpeed: 31, accel: 10, brake: 20, turn: 2.1, grip: 5.5,
        body: { w: 2.2, h: 0.9, l: 4.4, y: 0.85 },
        cabin: { w: 2.0, h: 0.75, l: 2.8, y: 1.7, z: -0.2 },
        wheelR: 0.6, wheelW: 0.5, wheelZ: 1.4, features: ['rack'],
        stats: { speed: 5, accel: 5, handling: 5 },
        defaultColor: '#2e7d32'
    },
    sedan: {
        name: 'Седан',
        desc: 'Сбалансированный: быстрый разгон и предсказуемость',
        maxSpeed: 36, accel: 11.5, brake: 22, turn: 2.4, grip: 4.0,
        body: { w: 2.0, h: 0.7, l: 4.6, y: 0.7 },
        cabin: { w: 1.8, h: 0.6, l: 2.4, y: 1.3, z: -0.4 },
        wheelR: 0.45, wheelW: 0.4, wheelZ: 1.5, features: [],
        stats: { speed: 7, accel: 7, handling: 7 },
        defaultColor: '#1e88e5'
    },
    hatch: {
        name: 'Хэтчбек',
        desc: 'Короткий и юркий: лучший в узких поворотах',
        maxSpeed: 39, accel: 14, brake: 24, turn: 3.1, grip: 4.6,
        body: { w: 1.8, h: 0.7, l: 3.7, y: 0.7 },
        cabin: { w: 1.7, h: 0.6, l: 2.2, y: 1.3, z: -0.2 },
        wheelR: 0.4, wheelW: 0.36, wheelZ: 1.2, features: [],
        stats: { speed: 6, accel: 9, handling: 9 },
        defaultColor: '#fdd835'
    },
    pickup: {
        name: 'Пикап',
        desc: 'Грузовой кузов и большая масса: медленный разгон',
        maxSpeed: 33, accel: 9, brake: 19, turn: 2.0, grip: 5.0,
        body: { w: 2.1, h: 0.8, l: 5.0, y: 0.8 },
        cabin: { w: 1.9, h: 0.6, l: 1.9, y: 1.5, z: 0.9 },
        wheelR: 0.5, wheelW: 0.45, wheelZ: 1.6, features: ['bed'],
        stats: { speed: 6, accel: 4, handling: 4 },
        defaultColor: '#8d6e63'
    },
    van: {
        name: 'Минивэн',
        desc: 'Высокий и просторный: устойчивый, но тяжелый в управлении',
        maxSpeed: 28, accel: 7.5, brake: 17, turn: 1.7, grip: 6.0,
        body: { w: 2.2, h: 1.5, l: 5.0, y: 1.25 },
        cabin: { w: 2.15, h: 0.5, l: 4.0, y: 1.9, z: 0 },
        wheelR: 0.5, wheelW: 0.45, wheelZ: 1.7, features: [],
        stats: { speed: 4, accel: 3, handling: 5 },
        defaultColor: '#eceff1'
    }
};

const CAR_TYPES = Object.keys(CARS);
const STAT_LABELS = { speed: 'Скорость', accel: 'Ускорение', handling: 'Управляемость' };
const COLORS = ['#e53935', '#1e88e5', '#fdd835', '#2e7d32', '#f5f5f5', '#212121', '#8e24aa', '#ff7043'];


// ============================================================
//  Утилиты
// ============================================================

const $ = id => document.getElementById(id);

// Если что-то сломалось, показываем текст ошибки вместо пустого экрана
function showError(message) {
    const box = $('error');
    box.textContent = `Ошибка: ${message}`;
    box.classList.remove('hidden');
}
window.addEventListener('error', e => showError(e.message));
window.addEventListener('unhandledrejection', e => showError(e.reason && e.reason.message ? e.reason.message : e.reason));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mod = (a, n) => ((a % n) + n) % n;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

// Поворот по кратчайшей дуге
const lerpAngle = (a, b, t) => {
    const d = (((b - a) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
    return a + d * t;
};

// Расстояние до ближайшей линии, кратной n
const distToLine = (v, n) => {
    const m = mod(v, n);
    return Math.min(m, n - m);
};

// Точка на дороге: близко к оси дороги по X или по Z
const onRoad = (x, z) =>
    distToLine(x, CROSS) < ROAD_W / 2 + 0.5 || distToLine(z, CROSS) < ROAD_W / 2 + 0.5;

// Близко к перекрестку: там не ставим разметку, фонари, парковку и застройку
const nearCross = v => distToLine(v, CROSS) < MARGIN;

// Дорога лежит на линии с индексом, кратным ROAD_STEP
const isRoadLine = index => mod(index, ROAD_STEP) === 0;

// Детерминированный генератор: один и тот же чанк всегда выглядит одинаково
function hash2(a, b) {
    let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
}

function makeRng(cx, cz) {
    let s = hash2(cx, cz) | 1;
    return () => {
        s = (s + 0x6d2b79f5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// Кэш текста HUD: DOM не трогаем, если значение не изменилось
const hudEl = {
    speed: $('hud-speed'),
    dist: $('hud-dist'),
    score: $('hud-score'),
    drift: $('drift-label')
};
const hudText = {};
function setHud(key, text) {
    if (hudText[key] !== text) {
        hudText[key] = text;
        hudEl[key].textContent = text;
    }
}


// ============================================================
//  Настройки: качество графики, трафик, камера, громкость
// ============================================================

const SETTINGS_KEY = 'car-settings';

// Пресеты качества: меняют сразу несколько параметров графики
const PRESETS = {
    low:    { shadows: false, bloom: false, skids: false, particles: true, viewDistance: 1, renderScale: 70 },
    medium: { shadows: true,  bloom: false, skids: true,  particles: true, viewDistance: 2, renderScale: 85 },
    high:   { shadows: true,  bloom: true,  skids: true,  particles: true, viewDistance: 2, renderScale: 100 }
};

const GRAPHICS_KEYS = ['shadows', 'bloom', 'skids', 'particles', 'viewDistance', 'renderScale'];

const DEFAULT_QUALITY = COARSE ? 'medium' : 'high';
const DEFAULT_SETTINGS = {
    quality: DEFAULT_QUALITY,
    ...PRESETS[DEFAULT_QUALITY],
    traffic: COARSE ? 12 : 18,    // сколько машин трафика
    camera: 100,                  // расстояние камеры, %
    steer: 100,                   // чувствительность руля, %
    minimap: true,
    master: 100,                  // общая громкость, %
    engine: 100,                  // громкость двигателя, %
    tires: 100,                   // громкость визга шин, %
    impacts: 100                  // громкость ударов, %
};

// Загрузка с проверкой: берем только значения нужного типа и ограничиваем диапазоны
function loadSettings() {
    let saved = {};
    try {
        saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {};
    } catch (e) {
        saved = {};
    }
    const s = { ...DEFAULT_SETTINGS };
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
        if (typeof saved[key] === typeof DEFAULT_SETTINGS[key]) s[key] = saved[key];
    }
    s.viewDistance = clamp(Math.round(s.viewDistance), 1, 3);
    s.renderScale = clamp(s.renderScale, 50, 100);
    s.traffic = clamp(Math.round(s.traffic), 0, 30);
    s.camera = clamp(s.camera, 70, 140);
    s.steer = clamp(s.steer, 50, 150);
    for (const k of ['master', 'engine', 'tires', 'impacts']) s[k] = clamp(s[k], 0, 100);
    if (!['low', 'medium', 'high', 'custom'].includes(s.quality)) s.quality = DEFAULT_QUALITY;
    return s;
}

const settings = loadSettings();

function saveSettings() {
    try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (e) {
        // хранилище недоступно: настройки не запомнятся
    }
}

// Дальность прорисовки в чанках берется из настроек
let viewR = settings.viewDistance;

// Плотность пикселей: ограничение устройства, умноженное на масштаб рендера из настроек
const pixelRatioFor = () => Math.min(window.devicePixelRatio, COARSE ? 1.5 : 2) * settings.renderScale / 100;


// ============================================================
//  Три.js: сцена, камера, свет, постобработка
// ============================================================

const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !COARSE, powerPreference: 'high-performance' });
renderer.setPixelRatio(pixelRatioFor());
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const SKY_DAY = new THREE.Color(0x9fd8ff);
const SKY_NIGHT = new THREE.Color(0x060a18);
scene.background = new THREE.Color(0x9fd8ff);
scene.fog = new THREE.Fog(0x9fd8ff, 90, 240);

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);

const hemi = new THREE.HemisphereLight(0xdfefff, 0x445566, 0.9);
const sun = new THREE.DirectionalLight(0xfff4e0, 1.6);
sun.castShadow = settings.shadows;
// На телефонах карта теней поменьше: экономим память и fill-rate
sun.shadow.mapSize.set(COARSE ? 1024 : 2048, COARSE ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 200 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.02;
scene.add(hemi, sun, sun.target);

// Постобработка (bloom для неона и фонарей) — только на компьютере: на телефонах дорого
let composer = null;
let bloom = null;
if (!COARSE) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.5, 0.85);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
}

function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (composer) {
        composer.setPixelRatio(renderer.getPixelRatio());
        composer.setSize(w, h);
    }
}
window.addEventListener('resize', resize);
resize();


// ============================================================
//  Применение настроек
// ============================================================

// Графика: разрешение, тени, дальность прорисовки
function applyGraphics() {
    renderer.setPixelRatio(pixelRatioFor());
    resize();

    // Тени можно просто отключить у источника света, материалы пересобирать не нужно
    sun.castShadow = settings.shadows;
    const size = COARSE ? 1024 : (settings.quality === 'high' || settings.quality === 'custom' ? 2048 : 1024);
    if (sun.shadow.mapSize.x !== size) {
        sun.shadow.mapSize.set(size, size);
        if (sun.shadow.map) {
            sun.shadow.map.dispose();
            sun.shadow.map = null;
        }
    }

    viewR = settings.viewDistance;
}

// Применяет все настройки сразу: графику, трафик, мини-карту, звук
function applySettings() {
    applyGraphics();
    $('minimap').classList.toggle('hidden', !settings.minimap);
    if (!settings.skids) clearSkids();
    if (car) setTrafficCount(settings.traffic);
    applyAudioState();
}


// ============================================================
//  Текстуры: процедурные, рисуются один раз на canvas
// ============================================================

function canvasTexture(size, draw, srgb = true) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    draw(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = COARSE ? 1 : 4;
    return t;
}

// Асфальт: мелкий шум и редкие трещины
const asphaltTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#2a2c31';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 2200; i++) {
        ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)';
        ctx.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        let x = Math.random() * s;
        let y = Math.random() * s;
        ctx.moveTo(x, y);
        for (let k = 0; k < 6; k++) {
            x += rand(-18, 18);
            y += rand(-18, 18);
            ctx.lineTo(x, y);
        }
        ctx.stroke();
    }
});

// Тротуар: плитка с швами
const sidewalkTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#5f6670';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#4a505a';
    ctx.lineWidth = 3;
    for (let i = 0; i <= s; i += s / 2) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(s, i); ctx.stroke();
    }
    for (let i = 0; i < 600; i++) {
        ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.1)';
        ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
    }
});

// Трава: пятна разного тона
const grassTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#1d3320';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 260; i++) {
        ctx.fillStyle = Math.random() < 0.5 ? 'rgba(90,160,80,0.10)' : 'rgba(0,0,0,0.12)';
        ctx.beginPath();
        ctx.arc(Math.random() * s, Math.random() * s, 2 + Math.random() * 7, 0, Math.PI * 2);
        ctx.fill();
    }
});

// Окна: вариант «днем» (цвет стекла с рамами) и «ночью» (какие окна светятся).
// Одна и та же сетка для обоих вариантов, поэтому свет совпадает со стеклом.
function windowTextures() {
    const size = 128;
    const cols = 4;
    const rows = 4;
    const cell = size / cols;
    const lit = [];
    for (let r = 0; r < rows; r++) {
        lit.push([]);
        for (let c = 0; c < cols; c++) lit[r].push(Math.random() < 0.45);
    }
    const draw = (ctx, emissive) => {
        ctx.fillStyle = emissive ? '#000' : '#2b3645';
        ctx.fillRect(0, 0, size, size);
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const x = c * cell + 6;
                const y = r * cell + 6;
                const w = cell - 12;
                const h = cell - 12;
                if (emissive) {
                    ctx.fillStyle = lit[r][c] ? '#ffe2a8' : '#000';
                } else {
                    ctx.fillStyle = '#1b2a3a';
                }
                ctx.fillRect(x, y, w, h);
                if (!emissive) {
                    ctx.fillStyle = 'rgba(180,220,255,0.15)';
                    ctx.fillRect(x + 2, y + 2, w * 0.4, h * 0.3);
                }
            }
        }
    };
    return {
        map: canvasTexture(size, ctx => draw(ctx, false)),
        emissive: canvasTexture(size, ctx => draw(ctx, true))
    };
}
const windowTex = windowTextures();

// Мягкое круглое пятно: дым, пыль, свет фонарей
function radialTexture(inner, outer) {
    return canvasTexture(128, (ctx, s) => {
        const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
        g.addColorStop(0, inner);
        g.addColorStop(0.5, outer);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, s, s);
    }, false);
}
const smokeTex = radialTexture('rgba(255,255,255,0.9)', 'rgba(255,255,255,0.35)');
const dustTex = radialTexture('rgba(255,235,190,0.9)', 'rgba(255,235,190,0.3)');
const lightPoolTex = radialTexture('rgba(255,236,180,0.95)', 'rgba(255,200,120,0.35)');


// ============================================================
//  Общие материалы и геометрия (low-poly стиль: плоское затенение, мало граней)
// ============================================================

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, ...extra });

// Размер плитки текстуры в метрах (чтобы асфальт и трава не растягивались на 100 м)
const TILE = { asphalt: 12, sidewalk: 3.5, grass: 9, window: 4 };

const MAT = {
    grass: std(0xffffff, { map: grassTex, roughness: 1 }),
    asphalt: std(0xffffff, { map: asphaltTex, roughness: 0.9 }),
    sidewalk: std(0xffffff, { map: sidewalkTex, roughness: 0.95 }),
    dash: std(0xf2f2f2, { roughness: 0.6 }),
    concrete: std(0x8c8c8c),
    trunk: std(0x5d4037),
    bush: std(0x2f6b34, { roughness: 1 }),
    bin: std(0x37474f),
    panel: std(0x1a1a1a),
    chrome: std(0xbfc6cc, { roughness: 0.2, metalness: 0.8 }),
    leaves: [0x2e7d32, 0x388e3c, 0x1b5e20].map(c => std(c, { roughness: 0.9 })),
    buildings: [0x3d4a5c, 0x5b6b7f, 0x2f3b4a, 0x6d5b4b, 0x4a5a4a, 0x7a6a5a]
        .map(c => std(c, { roughness: 0.8 })),
    roofs: [0x2a2f38, 0x4b3f35, 0x33434f].map(c => std(c, { roughness: 0.9 })),
    parked: [0x9e9e9e, 0x5d4037, 0x1565c0, 0xb71c1c, 0xf9a825, 0x263238]
        .map(c => std(c, { roughness: 0.4, metalness: 0.2 })),
    // Неон на крышах и вывесках: ночью светится, днем почти незаметен
    neon: [0xff2d95, 0x00e5ff, 0xffe600, 0x76ff03]
        .map(c => std(c, { emissive: c, emissiveIntensity: 1.5 })),
    // Окна: днем стекло с рамами, ночью светятся нужные окна (emissiveMap)
    windows: std(0xffffff, {
        map: windowTex.map,
        emissive: 0xffffff,
        emissiveMap: windowTex.emissive,
        emissiveIntensity: 0.1,
        roughness: 0.3
    }),
    lamp: std(0xfff3c4, { emissive: 0xffe9a8, emissiveIntensity: 2.5 }),
    lightPool: new THREE.MeshBasicMaterial({
        map: lightPoolTex, color: 0xffe0a0, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending
    }),
    pole: std(0x222831)
};

// Минимум граней: это и даёт полигональный вид
const GEO = {
    plane: new THREE.PlaneGeometry(1, 1),
    box: new THREE.BoxGeometry(1, 1, 1),
    pyramid: new THREE.ConeGeometry(1, 1, 4),   // крыша-пирамида (4 грани)
    cone5: new THREE.ConeGeometry(1, 1, 5),     // дерево
    cone6: new THREE.ConeGeometry(1, 1, 6),     // дерево, второй ярус
    cyl6: new THREE.CylinderGeometry(1, 1, 1, 6),
    cyl8: new THREE.CylinderGeometry(1, 1, 1, 8),
    ico: new THREE.IcosahedronGeometry(1, 0)    // куст: икосаэдр
};
const SHARED_GEOS = new Set(Object.values(GEO));

// Меш с позицией и масштабом; тени включены по умолчанию
function mesh(geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
}

// Плоский элемент на земле (земля, дороги, тротуары). uv масштабируется в мировые метры при склейке.
function flat(mat, x, y, z, sx, sz, tile = 0) {
    const m = mesh(GEO.plane, mat, x, y, z, sx, sz, 1);
    m.rotation.x = -Math.PI / 2;
    m.castShadow = false;
    m.userData.uv = tile ? [sx / tile, sz / tile] : [1, 1];
    return m;
}

function dashMesh(x, y, z, horizontal, sx = 0.25, sz = 4) {
    const m = mesh(GEO.box, MAT.dash, x, y, z, horizontal ? sz : sx, 0.02, horizontal ? sx : sz);
    m.castShadow = false;
    return m;
}


// ============================================================
//  Физика: cannon-es
// ============================================================

const world = new CANNON.World({ gravity: new CANNON.Vec3(0, 0, 0) });
world.broadphase = new CANNON.SAPBroadphase(world);  // быстрее перебора всех пар
world.allowSleep = true;                             // покоящиеся тела (припаркованные машины) спят
world.defaultContactMaterial.restitution = 0.1;      // столкновения почти без отскока
world.defaultContactMaterial.friction = 0.2;

// Статическое тело: здание, дерево, фонарь, барьер, бак
function addStatic(bodies, shape, x, y, z, yaw = 0) {
    const b = new CANNON.Body({ mass: 0, shape });
    b.position.set(x, y, z);
    if (yaw) b.quaternion.setFromEuler(0, yaw, 0);
    world.addBody(b);
    bodies.push(b);
    return b;
}

// Динамическое тело: машины у бордюра двигаются от ударов. Вращение отключено.
function addDynamic(bodies, shape, mass, x, y, z, yaw = 0) {
    const b = new CANNON.Body({ mass, shape, linearDamping: 0.3 });
    b.position.set(x, y, z);
    b.linearFactor.set(1, 0, 1);
    b.angularFactor.set(0, 0, 0);
    if (yaw) b.quaternion.setFromEuler(0, yaw, 0);
    world.addBody(b);
    bodies.push(b);
    return b;
}


// ============================================================
//  Процедурный мир из чанков
// ============================================================

const chunks = new Map();   // "cx,cz" -> { group, bodies, movers, owned }

// Фонарь: столб, светильник и пятно света на асфальте (ночью светится)
function addLamp(chunk, x, z) {
    chunk.group.add(mesh(GEO.cyl6, MAT.pole, x, 3.5, z, 0.18, 7, 0.18));
    const head = mesh(GEO.box, MAT.lamp, x, 6.9, z, 0.6, 0.25, 0.6);
    head.castShadow = false;
    chunk.group.add(head);
    const pool = flat(MAT.lightPool, x, 0.05, z, 10, 10);
    pool.receiveShadow = false;
    chunk.group.add(pool);
    addStatic(chunk.bodies, new CANNON.Sphere(0.35), x, 0.35, z);
}

// Дерево из двух ярусов кроны (низкополигональное)
function addTree(chunk, x, z, rnd) {
    const h = 2.5 + rnd() * 1.5;
    chunk.group.add(mesh(GEO.cyl6, MAT.trunk, x, 0.7, z, 0.3, 1.4, 0.3));
    chunk.group.add(mesh(GEO.cone5, pick(MAT.leaves), x, 1.4 + h / 2, z, 2.2, h, 2.2));
    chunk.group.add(mesh(GEO.cone6, pick(MAT.leaves), x, 1.4 + h * 0.9, z, 1.5, h * 0.6, 1.5));
    addStatic(chunk.bodies, new CANNON.Sphere(0.5), x, 0.5, z);
}

// Кусты: только декорация, машины через них проезжают
function addBush(chunk, x, z, rnd) {
    const s = 1 + rnd() * 0.8;
    const m = mesh(GEO.ico, MAT.bush, x, 0.5 * s, z, 1.6 * s, 1.0 * s, 1.6 * s);
    m.castShadow = false;
    chunk.group.add(m);
}

function addBarrier(chunk, x, z, rnd) {
    const yaw = rnd() * Math.PI;
    const m = mesh(GEO.box, MAT.concrete, x, 0.5, z, 6, 1, 0.5);
    m.rotation.y = yaw;
    chunk.group.add(m);
    addStatic(chunk.bodies, new CANNON.Box(new CANNON.Vec3(3, 0.5, 0.25)), x, 0.5, z, yaw);
}

// Мусорный бак у тротуара
function addBin(chunk, x, z) {
    chunk.group.add(mesh(GEO.cyl8, MAT.bin, x, 0.5, z, 0.45, 1.0, 0.45));
    addStatic(chunk.bodies, new CANNON.Sphere(0.4), x, 0.4, z);
}

// Рекламный щит на столбе с неоновой подсветкой
function addBillboard(chunk, x, z) {
    chunk.group.add(mesh(GEO.cyl6, MAT.pole, x, 3, z, 0.25, 6, 0.25));
    const panel = mesh(GEO.box, pick(MAT.neon), x, 6.4, z, 4.5, 2.2, 0.3);
    panel.castShadow = false;
    chunk.group.add(panel);
    addStatic(chunk.bodies, new CANNON.Sphere(0.5), x, 0.5, z);
}

// Припаркованная машина у бордюра. Отдельная группа с динамическим телом:
// её не объединяем в геометрию чанка, потому что её можно сбить.
function addParkedCar(chunk, x, z, alongZ) {
    const yaw = alongZ ? 0 : Math.PI / 2;
    const body = addDynamic(chunk.bodies, new CANNON.Box(new CANNON.Vec3(1, 0.5, 2.2)), 500, x, 0.6, z, yaw);
    body.allowSleep = true;
    body.isParked = true;

    const pg = new THREE.Group();
    pg.position.set(x, 0, z);
    pg.quaternion.copy(body.quaternion);
    pg.add(mesh(GEO.box, pick(MAT.parked), 0, 0.6, 0, 2.0, 1.0, 4.4));
    pg.add(mesh(GEO.box, MAT.panel, 0, 1.25, -0.2, 1.7, 0.5, 2.2));
    pg.userData.body = body;
    chunk.group.add(pg);
    chunk.movers.push({ pg, body });
}

// Окно: полоса со светящимися окнами на грани здания. Текстура растягивается по метрам (uv).
function windowStrip(chunk, x, y, z, sx, sy, sz) {
    const m = mesh(GEO.box, MAT.windows, x, y, z, sx, sy, sz);
    m.castShadow = false;
    // Окна повторяются каждые TILE.window метров по длинной стороне и высоте
    const long = Math.max(sx, sz);
    m.userData.uv = [long / TILE.window, sy / TILE.window];
    chunk.group.add(m);
}

// Здание не должно перекрывать другие здания и выходить за отступ
function addBuilding(chunk, x0, z0, rnd, placed) {
    const w = 8 + rnd() * 10;
    const d = 8 + rnd() * 10;
    const h = 6 + rnd() * 30;
    const bx = x0 + MARGIN + w / 2 + rnd() * (CHUNK - 2 * MARGIN - w);
    const bz = z0 + MARGIN + d / 2 + rnd() * (CHUNK - 2 * MARGIN - d);

    const box = { x0: bx - w / 2, x1: bx + w / 2, z0: bz - d / 2, z1: bz + d / 2 };
    if (placed.some(p => box.x0 < p.x1 + 1 && box.x1 > p.x0 - 1 && box.z0 < p.z1 + 1 && box.z1 > p.z0 - 1)) return;
    placed.push(box);

    const g = chunk.group;

    // Основной объем
    g.add(mesh(GEO.box, pick(MAT.buildings), bx, h / 2, bz, w, h, d));

    // Цоколь: темная полоса у земли
    g.add(mesh(GEO.box, MAT.roofs[0], bx, 0.6, bz, w + 0.1, 1.2, d + 0.1));

    // Крыша: пирамида или надстройка-башня (часть зданий)
    const roofY = h;
    if (rnd() < 0.4) {
        const rh = 2 + rnd() * 3;
        const pyr = mesh(GEO.pyramid, pick(MAT.roofs), bx, roofY + rh / 2, bz, w * 0.71, rh, d * 0.71);
        pyr.rotation.y = Math.PI / 4;
        g.add(pyr);
    } else if (rnd() < 0.5) {
        const tw = w * rand(0.4, 0.6);
        const td = d * rand(0.4, 0.6);
        const th = h * rand(0.2, 0.4);
        g.add(mesh(GEO.box, pick(MAT.buildings), bx + rand(-1, 1), roofY + th / 2, bz + rand(-1, 1), tw, th, td));
        // Окна на башне
        for (const sx of [-1, 1]) windowStrip(chunk, bx + rand(-1, 1) + sx * (tw / 2 + 0.03), roofY + th / 2, bz, 0.06, th * 0.7, td * 0.7);
    }

    // Окна на боковых гранях: ночью светятся
    for (const sx of [-1, 1]) windowStrip(chunk, bx + sx * (w / 2 + 0.03), h / 2, bz, 0.06, h * 0.8, d * 0.75);
    for (const sz of [-1, 1]) windowStrip(chunk, bx, h / 2, bz + sz * (d / 2 + 0.03), w * 0.75, h * 0.8, 0.06);

    // Детали крыши: кондиционеры и неоновая вывеска
    for (let i = 0; i < 2; i++) {
        g.add(mesh(GEO.box, MAT.concrete, bx + rand(-w / 3, w / 3), roofY + 0.4, bz + rand(-d / 3, d / 3), 1.2, 0.8, 1.0));
    }
    if (rnd() < 0.6) {
        const neon = mesh(GEO.box, pick(MAT.neon), bx, roofY + 0.1, bz, w * 0.5, 0.2, d * 0.5);
        neon.castShadow = false;
        g.add(neon);
    }

    addStatic(chunk.bodies, new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)), bx, h / 2, bz);
}

// Создание одного чанка: земля, дороги, тротуары, разметка, фонари, парковка, застройка
function buildChunk(cx, cz) {
    const chunk = { group: new THREE.Group(), bodies: [], movers: [], owned: { geos: [] } };
    const g = chunk.group;
    const x0 = cx * CHUNK;
    const z0 = cz * CHUNK;
    const rnd = makeRng(cx, cz);

    // Земля
    g.add(flat(MAT.grass, x0 + CHUNK / 2, 0, z0 + CHUNK / 2, CHUNK, CHUNK, TILE.grass));

    // Вертикальная дорога на левом краю чанка, с тротуарами и краевыми линиями.
    // Тротуары обрываются у перекрестка, чтобы не перекрывать поперечную дорогу.
    if (isRoadLine(cx)) {
        g.add(flat(MAT.asphalt, x0, 0.02, z0 + CHUNK / 2, ROAD_W, CHUNK, TILE.asphalt));
        const zFrom = z0 + (isRoadLine(cz) ? ROAD_W / 2 + 1 : 0);
        const zTo = z0 + CHUNK - (isRoadLine(cz + 1) ? ROAD_W / 2 + 1 : 0);
        for (const side of [-1, 1]) {
            g.add(flat(MAT.sidewalk, x0 + side * SIDEWALK_X, 0.03, (zFrom + zTo) / 2, SIDEWALK_W, zTo - zFrom, TILE.sidewalk));
            // Сплошная белая линия у бордюра
            g.add(dashMesh(x0 + side * (ROAD_W / 2 - 0.5), 0.035, (zFrom + zTo) / 2, false, 0.25, zTo - zFrom));
        }
        for (let z = z0 + 10; z < z0 + CHUNK - 5; z += 10) {
            if (!nearCross(z)) g.add(dashMesh(x0, 0.03, z, false));
        }
    }

    // Горизонтальная дорога на нижнем краю чанка, с тротуарами и краевыми линиями
    if (isRoadLine(cz)) {
        g.add(flat(MAT.asphalt, x0 + CHUNK / 2, 0.02, z0, CHUNK, ROAD_W, TILE.asphalt));
        const xFrom = x0 + (isRoadLine(cx) ? ROAD_W / 2 + 1 : 0);
        const xTo = x0 + CHUNK - (isRoadLine(cx + 1) ? ROAD_W / 2 + 1 : 0);
        for (const side of [-1, 1]) {
            g.add(flat(MAT.sidewalk, (xFrom + xTo) / 2, 0.03, z0 + side * SIDEWALK_X, xTo - xFrom, SIDEWALK_W, TILE.sidewalk));
            g.add(dashMesh((xFrom + xTo) / 2, 0.035, z0 + side * (ROAD_W / 2 - 0.5), true, 0.25, xTo - xFrom));
        }
        for (let x = x0 + 10; x < x0 + CHUNK - 5; x += 10) {
            if (!nearCross(x)) g.add(dashMesh(x, 0.03, z0, true));
        }
    }

    // Перекресток (левый нижний угол чанка): зебры по всем четырем подходам
    if (isRoadLine(cx) && isRoadLine(cz)) {
        for (const s of [-1, 1]) {
            for (let k = 0; k < 6; k++) {
                // Поперечная дорога: зебра вдоль Z, полосы идут вдоль движения по X
                g.add(dashMesh(x0 - 5 + k * 2, 0.04, z0 + s * 9, false, 0.9, 4));
                // Вертикальная дорога: полосы вдоль X
                g.add(dashMesh(x0 + s * 9, 0.04, z0 - 5 + k * 2, true, 0.9, 4));
            }
        }
    }

    // Фонари вдоль дорог: каждый объект принадлежит тому чанку, в котором стоит
    for (const side of [-9, 9]) {
        for (const X of [x0, x0 + CHUNK]) {
            if (!isRoadLine(X / CHUNK)) continue;
            const px = X + side;
            if (px < x0 || px >= x0 + CHUNK) continue;
            for (let z = z0 + 15; z < z0 + CHUNK; z += 30) {
                if (!nearCross(z)) addLamp(chunk, px, z);
            }
        }
        for (const Z of [z0, z0 + CHUNK]) {
            if (!isRoadLine(Z / CHUNK)) continue;
            const pz = Z + side;
            if (pz < z0 || pz >= z0 + CHUNK) continue;
            for (let x = x0 + 15; x < x0 + CHUNK; x += 30) {
                if (!nearCross(x)) addLamp(chunk, x, pz);
            }
        }
    }

    // Припаркованные машины у бордюра (на краю дороги)
    for (const side of [-6.3, 6.3]) {
        for (const X of [x0, x0 + CHUNK]) {
            if (!isRoadLine(X / CHUNK)) continue;
            const px = X + side;
            if (px < x0 || px >= x0 + CHUNK) continue;
            for (let z = z0 + 8; z < z0 + CHUNK - 8; z += 18) {
                if (!nearCross(z) && rnd() < 0.35) addParkedCar(chunk, px, z, true);
            }
        }
        for (const Z of [z0, z0 + CHUNK]) {
            if (!isRoadLine(Z / CHUNK)) continue;
            const pz = Z + side;
            if (pz < z0 || pz >= z0 + CHUNK) continue;
            for (let x = x0 + 8; x < x0 + CHUNK - 8; x += 18) {
                if (!nearCross(x) && rnd() < 0.35) addParkedCar(chunk, x, pz, false);
            }
        }
    }

    // Мусорные баки на тротуаре рядом с фонарями
    for (const X of [x0, x0 + CHUNK]) {
        if (!isRoadLine(X / CHUNK)) continue;
        const px = X + 10.5;
        if (px >= x0 && px < x0 + CHUNK) {
            for (let z = z0 + 22; z < z0 + CHUNK; z += 30) {
                if (!nearCross(z) && rnd() < 0.3) addBin(chunk, px, z);
            }
        }
    }

    // Застройка и декорации внутри блока
    const placed = [];
    const count = 14 + Math.floor(rnd() * 8);
    for (let i = 0; i < count; i++) {
        const kind = rnd();
        const px = x0 + MARGIN + rnd() * (CHUNK - 2 * MARGIN);
        const pz = z0 + MARGIN + rnd() * (CHUNK - 2 * MARGIN);
        if (kind < 0.55) addBuilding(chunk, x0, z0, rnd, placed);
        else if (kind < 0.75) addTree(chunk, px, pz, rnd);
        else if (kind < 0.85) addBush(chunk, px, pz, rnd);
        else if (kind < 0.93) addBarrier(chunk, px, pz, rnd);
        else addBillboard(chunk, px, pz);
    }

    // Склейка статичных мешей по материалам: меньше draw call
    mergeChunk(chunk);
    scene.add(g);
    return chunk;
}

// Склейка статичных мешей чанка по материалам и флагам теней.
// Движущиеся машины (с userData.body) не трогаем. uv масштабируем в мировые метры.
function mergeChunk(chunk) {
    const g = chunk.group;
    g.updateMatrixWorld(true);

    const buckets = new Map();
    g.traverse(o => {
        if (!o.isMesh || (o.parent && o.parent.userData.body)) return;
        const key = `${o.material.uuid}|${o.castShadow ? 1 : 0}|${o.receiveShadow ? 1 : 0}`;
        let b = buckets.get(key);
        if (!b) {
            b = { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, geos: [], meshes: [] };
            buckets.set(key, b);
        }
        // Геометрия переносится в мировые координаты, uv масштабируется по размеру объекта
        const tmp = o.geometry.clone();
        if (o.userData.uv) {
            const uv = tmp.attributes.uv;
            const [su, sv] = o.userData.uv;
            for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
        }
        tmp.applyMatrix4(o.matrixWorld);
        b.geos.push(tmp.toNonIndexed());
        tmp.dispose();
        b.meshes.push(o);
    });

    for (const b of buckets.values()) {
        const merged = mergeGeometries(b.geos, false);
        b.geos.forEach(geo => geo.dispose());
        b.meshes.forEach(m => g.remove(m));
        if (merged) {
            const m = new THREE.Mesh(merged, b.mat);
            m.castShadow = b.cast;
            m.receiveShadow = b.recv;
            g.add(m);
            chunk.owned.geos.push(merged);
        }
    }
}

function unloadChunk(key) {
    const chunk = chunks.get(key);
    scene.remove(chunk.group);
    chunk.bodies.forEach(b => world.removeBody(b));
    chunk.owned.geos.forEach(geo => geo.dispose());
    chunks.delete(key);
}

// Подгружает чанки вокруг точки и выгружает дальние.
// budget ограничивает число новых чанков за кадр, чтобы не было подвисаний.
function updateChunks(px, pz, budget) {
    const cx = Math.floor(px / CHUNK);
    const cz = Math.floor(pz / CHUNK);
    let built = 0;

    for (let dz = -viewR; dz <= viewR; dz++) {
        for (let dx = -viewR; dx <= viewR; dx++) {
            const key = `${cx + dx},${cz + dz}`;
            if (!chunks.has(key) && built < budget) {
                chunks.set(key, buildChunk(cx + dx, cz + dz));
                built++;
            }
        }
    }

    for (const key of [...chunks.keys()]) {
        const [kx, kz] = key.split(',').map(Number);
        if (Math.abs(kx - cx) > (viewR + 1) || Math.abs(kz - cz) > (viewR + 1)) unloadChunk(key);
    }
}

// Синхронизация припаркованных машин с физикой
function syncMovers() {
    for (const chunk of chunks.values()) {
        for (const m of chunk.movers) {
            m.pg.position.set(m.body.position.x, 0, m.body.position.z);
            m.pg.quaternion.copy(m.body.quaternion);
        }
    }
}


// ============================================================
//  Модели машин (процедурные, low-poly, с деталями)
// ============================================================

// withLight: у игрока есть настоящий прожектор; у трафика только светящиеся фары — это дешевле
function buildCar(type, color, withLight) {
    const cfg = CARS[type];
    const { body, cabin } = cfg;
    const group = new THREE.Group();

    // Все материалы и геометрии, созданные для этой машины, запоминаем для освобождения
    const owned = { geos: [], mats: [] };
    const own = m => { owned.mats.push(m); return m; };

    const paint = own(std(color, { roughness: 0.35, metalness: 0.2 }));
    const glass = own(std(0x14202b, { roughness: 0.1, metalness: 0.6 }));
    const black = own(std(0x111111, { roughness: 0.8 }));
    const chrome = own(std(0xc9d1d8, { roughness: 0.2, metalness: 0.8 }));
    const headMat = own(std(0xffffff, { emissive: 0xfff3c4, emissiveIntensity: 1.5 }));
    const tailMat = own(std(0x550000, { emissive: 0xff1a1a, emissiveIntensity: 0.6 }));

    // Кузов: нижняя часть, верхняя часть и кабина с тонированными стеклами
    group.add(mesh(GEO.box, paint, 0, body.y, 0, body.w, body.h, body.l));
    group.add(mesh(GEO.box, black, 0, body.y - body.h / 2 + 0.12, 0, body.w * 1.01, 0.22, body.l * 1.01));   // порог
    group.add(mesh(GEO.box, glass, 0, cabin.y, cabin.z, cabin.w, cabin.h, cabin.l));
    group.add(mesh(GEO.box, paint, 0, cabin.y + cabin.h / 2 + 0.02, cabin.z, cabin.w * 0.9, 0.04, cabin.l * 0.9));    // крыша

    // Решетка радиатора и бампер
    group.add(mesh(GEO.box, black, 0, body.y - 0.05, body.l / 2 + 0.02, body.w * 0.6, body.h * 0.5, 0.05));
    group.add(mesh(GEO.box, black, 0, body.y - body.h / 2 + 0.1, -body.l / 2 - 0.02, body.w * 0.95, 0.2, 0.1));

    // Зеркала заднего вида у кабины
    for (const sx of [-1, 1]) {
        group.add(mesh(GEO.box, paint, sx * (cabin.w / 2 + 0.12), cabin.y + 0.1, cabin.z + cabin.l / 2 - 0.25, 0.22, 0.14, 0.2));
    }

    // Выхлопные трубы сзади
    const pipeGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.2, 8);
    owned.geos.push(pipeGeo);
    for (const sx of [-1, 1]) {
        const pipe = new THREE.Mesh(pipeGeo, chrome);
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(sx * 0.5, body.y - body.h / 2 + 0.15, -body.l / 2 - 0.1);
        group.add(pipe);
    }

    // Колеса: восьмигранники с хромированными дисками. Вращаются вокруг оси X.
    const wheelGeo = new THREE.CylinderGeometry(cfg.wheelR, cfg.wheelR, cfg.wheelW, 8);
    const rimGeo = new THREE.CylinderGeometry(cfg.wheelR * 0.55, cfg.wheelR * 0.55, 0.04, 6);
    owned.geos.push(wheelGeo, rimGeo);
    const wheels = [];
    for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
            const pivot = new THREE.Group();
            pivot.rotation.z = Math.PI / 2;
            pivot.position.set(sx * body.w / 2, cfg.wheelR, sz * cfg.wheelZ);
            const wheel = new THREE.Mesh(wheelGeo, black);
            wheel.castShadow = true;
            for (const side of [-1, 1]) {
                const rim = new THREE.Mesh(rimGeo, chrome);
                rim.position.y = side * (cfg.wheelW / 2 + 0.01);
                wheel.add(rim);
            }
            pivot.add(wheel);
            group.add(pivot);
            wheels.push(wheel);
        }
    }

    // Фары (спереди) и стоп-сигналы (сзади): полоски во всю ширину
    const headGeo = new THREE.BoxGeometry(0.4, 0.15, 0.1);
    const lightBarGeo = new THREE.BoxGeometry(body.w * 0.8, 0.08, 0.06);
    owned.geos.push(headGeo, lightBarGeo);
    for (const sx of [-1, 1]) {
        const head = new THREE.Mesh(headGeo, headMat);
        head.position.set(sx * 0.6 * body.w / 2, body.y, body.l / 2 + 0.02);
        group.add(head);
        const tail = new THREE.Mesh(headGeo, tailMat);
        tail.position.set(sx * 0.6 * body.w / 2, body.y, -body.l / 2 - 0.02);
        group.add(tail);
    }
    const tailBar = new THREE.Mesh(lightBarGeo, tailMat);
    tailBar.position.set(0, body.y + 0.1, -body.l / 2 - 0.03);
    group.add(tailBar);

    // Детали моделей
    if (cfg.features.includes('spoiler')) {
        group.add(mesh(GEO.box, black, 0, body.y + body.h / 2 + 0.1, -body.l / 2 + 0.2, body.w * 0.9, 0.08, 0.35));
        for (const sx of [-1, 1]) {
            group.add(mesh(GEO.box, black, sx * body.w * 0.35, body.y + body.h / 2 + 0.04, -body.l / 2 + 0.2, 0.06, 0.12, 0.2));
        }
    }
    if (cfg.features.includes('rack')) {
        group.add(mesh(GEO.box, black, 0, cabin.y + cabin.h / 2 + 0.08, cabin.z, cabin.w * 0.9, 0.08, cabin.l * 0.9));
    }
    if (cfg.features.includes('bed')) {
        // Открытый кузов: темный пол и борта
        group.add(mesh(GEO.box, black, 0, body.y + body.h / 2 + 0.03, -1.0, body.w * 0.9, 0.06, 2.0));
        for (const sx of [-1, 1]) {
            group.add(mesh(GEO.box, paint, sx * body.w * 0.46, body.y + body.h / 2 + 0.2, -1.0, 0.08, 0.4, 2.0));
        }
    }

    // Фара-прожектор: только у игрока, светит на дорогу впереди
    let headSpot = null;
    if (withLight) {
        headSpot = new THREE.SpotLight(0xfff1c1, 0, 45, Math.PI / 6, 0.6, 1.2);
        headSpot.position.set(0, body.y, body.l / 2);
        headSpot.target.position.set(0, 0, 25);
        group.add(headSpot, headSpot.target);
    }

    group.userData.owned = owned;
    return { group, wheels, tailMats: [tailMat], headMat, headSpot };
}

// Освобождение GPU-ресурсов машины (общие геометрии и материалы не трогаем)
function disposeCar(group) {
    const owned = group.userData.owned;
    if (!owned) return;
    owned.geos.forEach(geo => geo.dispose());
    owned.mats.forEach(mat => mat.dispose());
}

// Иллюстрация машины сверху: SVG по тем же размерам, что и 3D-модель
function carSvg(type, color) {
    const cfg = CARS[type];
    const { body, cabin } = cfg;
    const S = 24;                   // пикселей на метр
    const cx = 60;
    const cy = 100;
    const f = v => v.toFixed(1);
    const rect = (x, y, w, h, fill, extra = '') =>
        `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill}" ${extra}/>`;

    let s = '';
    for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
            const wx = cx + sx * body.w / 2 * S;
            const wy = cy - sz * cfg.wheelZ * S;
            s += rect(wx - cfg.wheelW * S / 2, wy - cfg.wheelR * S, cfg.wheelW * S, cfg.wheelR * 2 * S, '#111', 'rx="2"');
        }
    }
    s += rect(cx - body.w * S / 2, cy - body.l * S / 2, body.w * S, body.l * S, color, 'rx="9" stroke="#0008" stroke-width="2"');
    s += rect(cx - cabin.w * S / 2, cy - cabin.z * S - cabin.l * S / 2, cabin.w * S, cabin.l * S, '#14202b', 'rx="6" opacity="0.9"');
    for (const sx of [-1, 1]) {
        s += rect(cx + sx * body.w * S * 0.3 - 4, cy - body.l * S / 2 + 3, 8, 4, '#fff3c4', 'rx="2"');
        s += rect(cx + sx * body.w * S * 0.3 - 4, cy + body.l * S / 2 - 7, 8, 4, '#ff1a1a', 'rx="2"');
    }
    if (cfg.features.includes('spoiler')) {
        s += rect(cx - body.w * S * 0.45, cy + body.l * S / 2 - 12, body.w * S * 0.9, 4, '#111');
    }
    if (cfg.features.includes('rack')) {
        s += rect(cx - cabin.w * S * 0.45, cy - cabin.z * S - cabin.l * S * 0.45, cabin.w * S * 0.9, cabin.l * S * 0.9, 'none', 'stroke="#111" stroke-width="2"');
    }
    if (cfg.features.includes('bed')) {
        s += rect(cx - body.w * S * 0.45, cy, body.w * S * 0.9, 2 * S, '#1b1b1b', 'opacity="0.85"');
    }
    return `<svg viewBox="0 0 120 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${s}</svg>`;
}


// ============================================================
//  Машина игрока
// ============================================================

let car = null;
let shake = 0;     // дрожание камеры после удара

function createCar(type, color) {
    const cfg = CARS[type];
    const model = buildCar(type, color, true);
    scene.add(model.group);

    const body = new CANNON.Body({
        mass: 800,
        shape: new CANNON.Box(new CANNON.Vec3(cfg.body.w / 2, 0.5, cfg.body.l / 2))
    });
    body.position.set(0, CAR_Y, 0);
    body.linearFactor.set(1, 0, 1);    // не двигаемся по вертикали
    body.angularFactor.set(0, 0, 0);   // вращение задаем сами
    body.linearDamping = 0;
    body.allowSleep = false;           // управляем скоростью каждый шаг, спать не должны
    world.addBody(body);

    const c = {
        type, cfg, body, ...model,
        theta: 0,          // курс (поворот вокруг Y)
        steer: 0,          // плавный поворот руля, от -1 до 1
        speed: 0,          // продольная скорость, м/с
        lat: 0,            // поперечная скорость (занос), м/с
        brake: false,
        drifting: false,
        hitTimer: 0,
        skidTimer: 0,
        distance: 0,
        score: 0
    };

    // Удар: дрожание камеры и искры при сильном столкновении
    body.addEventListener('collide', e => {
        if (car !== c || c.hitTimer > 0) return;
        const impact = Math.hypot(c.speed, c.lat);
        if (impact > 6) {
            playImpact(impact / 25);
            registerCrash(e.body);
            c.hitTimer = 0.2;
            shake = Math.min(1, impact / 25);
            for (let i = 0; i < 4; i++) {
                if (settings.particles) sparks.emit(body.position.x, 0.8, body.position.z, rand(-4, 4), rand(2, 6), rand(-4, 4), 0.4);
            }
        }
    });

    return c;
}

const input = { up: false, down: false, left: false, right: false, hand: false, drift: false };

// Одна физическая итерация: газ, тормоз, руление, трение, занос
function stepCar(dt) {
    const { cfg, body } = car;
    const th = car.theta;
    const s = Math.sin(th);
    const c = Math.cos(th);

    // Скорость в системе машины: вперед (vF) и вбок (vL)
    let vF = body.velocity.x * s + body.velocity.z * c;
    let vL = body.velocity.x * c - body.velocity.z * s;

    const targetSteer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const handbrake = input.hand;
    const drift = input.drift;
    car.hitTimer = Math.max(0, car.hitTimer - dt);

    // Руль: быстро уходит в сторону и быстро возвращается в центр
    const steerRate = targetSteer !== 0 ? 10 : 14;
    car.steer = lerp(car.steer, targetSteer, 1 - Math.exp(-steerRate * dt));

    // Газ: на старте машина получает больше тяги, у максимальной скорости ускорение падает
    const moveK = clamp(Math.abs(vF) / 8, 0, 1);
    if (input.up && vF < cfg.maxSpeed) {
        const launch = 1 + 0.5 * (1 - clamp(Math.abs(vF) / 10, 0, 1));
        vF += cfg.accel * launch * dt * Math.max(0.15, 1 - vF / cfg.maxSpeed);
    }

    // Тормоз: сначала тормозим, потом едем задним ходом (медленнее)
    if (input.down) {
        if (vF > 0.5) vF -= cfg.brake * dt;
        else vF = Math.max(vF - cfg.accel * 0.5 * dt, -cfg.maxSpeed * 0.35);
    }

    // Накат: машина замедляется сама, если не жмем газ и тормоз
    if (!input.up && !input.down) {
        vF -= Math.sign(vF) * Math.min(Math.abs(vF), 3 * dt);
    }

    // Ручник гасит продольную скорость
    if (handbrake) {
        vF -= Math.sign(vF) * Math.min(Math.abs(vF), 6 * dt);
    }

    // Руление: чем выше скорость, тем медленнее поворот
    const turnK = 1 - 0.25 * Math.abs(vF) / cfg.maxSpeed;
    const dir = Math.sign(vF || 1);
    car.theta += car.steer * cfg.turn * (settings.steer / 100) * moveK * dir * turnK * dt;

    // Дрифт (Shift): сцепление падает, машина сама «разворачивается» в занос
    if (drift && Math.abs(car.steer) > 0.2 && Math.abs(vF) > 12) {
        car.theta += car.steer * 1.1 * dt * dir;
    }
    // Ручник: начало заноса при повороте
    if (handbrake && Math.abs(car.steer) > 0.3 && Math.abs(vF) > 10) {
        car.theta += car.steer * 0.8 * dt * dir;
    }

    // Боковое трение: чем меньше сцепление, тем сильнее занос.
    // Ручник и дрифт снижают сцепление.
    const grip = cfg.grip * (handbrake ? 0.25 : 1) * (drift ? 0.4 : 1);
    vL *= Math.exp(-grip * dt);

    // Собираем скорость обратно в мировые координаты по новому курсу
    const ns = Math.sin(car.theta);
    const nc = Math.cos(car.theta);
    body.velocity.set(vF * ns + vL * nc, 0, vF * nc - vL * ns);
    body.quaternion.setFromEuler(0, car.theta, 0);
    body.angularVelocity.set(0, 0, 0);
    body.position.y = CAR_Y;

    car.speed = vF;
    car.lat = vL;
    car.brake = input.down || handbrake;
    car.drifting = Math.abs(vL) > 4 && Math.abs(vF) > 10;

    // Пройденный путь и очки: за метры, за скорость и за занос (дрифт дает x2)
    car.distance += Math.abs(vF) * dt;
    car.score += Math.abs(vF) * dt * 0.1;
    if (car.drifting) car.score += Math.abs(vL) * dt * (drift || handbrake ? 2.4 : 1.2);
}

function syncCarMesh(dt) {
    const p = car.body.position;
    car.group.position.set(p.x, 0, p.z);
    car.group.rotation.y = car.theta;
    for (const w of car.wheels) w.rotation.y += car.speed * dt / car.cfg.wheelR;
}


// ============================================================
//  Следы от шин: InstancedMesh, один draw call на все следы
// ============================================================

const skidMat = new THREE.MeshBasicMaterial({
    color: 0x0b0b0d, transparent: true, opacity: 0.6, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4
});
const skids = new THREE.InstancedMesh(GEO.plane, skidMat, SKID_MAX);
skids.frustumCulled = false;
const skidLife = new Float32Array(SKID_MAX);
let skidNext = 0;
let skidDirty = false;
const skidTmpM = new THREE.Matrix4();
const skidTmpP = new THREE.Vector3();
const skidTmpQ = new THREE.Quaternion();
const skidTmpS = new THREE.Vector3();
const skidQX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const skidAxisY = new THREE.Vector3(0, 1, 0);
const ZERO_SCALE = new THREE.Matrix4().makeScale(0, 0, 0);
for (let i = 0; i < SKID_MAX; i++) skids.setMatrixAt(i, ZERO_SCALE);
skids.instanceMatrix.needsUpdate = true;
scene.add(skids);

function placeSkid(x, z, theta) {
    const i = skidNext;
    skidNext = (skidNext + 1) % SKID_MAX;
    skidTmpP.set(x, 0.035, z);
    skidTmpQ.setFromAxisAngle(skidAxisY, theta).multiply(skidQX);
    skidTmpS.set(0.35, 1.2, 1);
    skidTmpM.compose(skidTmpP, skidTmpQ, skidTmpS);
    skids.setMatrixAt(i, skidTmpM);
    skidLife[i] = SKID_LIFE;
    skidDirty = true;
}

// Старение следов: умершие прячем нулевым масштабом
function clearSkids() {
    for (let i = 0; i < SKID_MAX; i++) {
        skids.setMatrixAt(i, ZERO_SCALE);
        skidLife[i] = 0;
    }
    skids.instanceMatrix.needsUpdate = true;
}

function updateSkids(dt) {
    for (let i = 0; i < SKID_MAX; i++) {
        if (skidLife[i] <= 0) continue;
        skidLife[i] -= dt;
        if (skidLife[i] <= 0) {
            skids.setMatrixAt(i, ZERO_SCALE);
            skidDirty = true;
        }
    }
    if (skidDirty) {
        skids.instanceMatrix.needsUpdate = true;
        skidDirty = false;
    }
}


// ============================================================
//  Трафик: динамические машины, правое движение, плавные повороты по кривой Безье
// ============================================================

const traffic = [];

// Правостороннее движение. При движении по +Z правая сторона — это -X, по -Z — +X,
// по +X — +Z, по -X — -Z.
function laneFor(axis, dir) {
    if (axis === 'z') return dir > 0 ? -LANE : LANE;
    return dir > 0 ? LANE : -LANE;
}

// Курс, по которому смотрит модель, при движении по прямой
function headingOf(t) {
    if (t.axis === 'z') return t.dir > 0 ? 0 : Math.PI;
    return t.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
}

// Положение машины по состоянию (ось, дорога, координата вдоль, полоса)
function positionOf(t) {
    return t.axis === 'z' ? { x: t.road + t.lane, z: t.along } : { x: t.along, z: t.road + t.lane };
}

// Новая дорога рядом с игроком: впереди или позади, на полосе своего направления
function placeTraffic(t, px, pz) {
    t.turn = null;
    t.axis = Math.random() < 0.5 ? 'x' : 'z';
    const nearest = Math.round((t.axis === 'z' ? px : pz) / CROSS) + Math.round(rand(-1, 1));
    t.road = nearest * CROSS;
    t.dir = Math.random() < 0.5 ? -1 : 1;
    t.along = (t.axis === 'z' ? pz : px) + (Math.random() < 0.5 ? -1 : 1) * rand(120, 220);
    t.speed = rand(8, 18);
    t.lane = laneFor(t.axis, t.dir);

    // Телепорт допустим только при появлении далеко от игрока
    const pos = positionOf(t);
    t.body.position.set(pos.x, CAR_Y, pos.z);
    t.heading = headingOf(t);
    t.body.quaternion.setFromEuler(0, t.heading, 0);
    t.body.velocity.set(t.axis === 'x' ? t.dir * t.speed : 0, 0, t.axis === 'z' ? t.dir * t.speed : 0);
}

function spawnTraffic(px, pz) {
    const type = pick(CAR_TYPES);
    const cfg = CARS[type];
    const model = buildCar(type, pick(COLORS), false);
    scene.add(model.group);

    // Динамическое тело: сталкивается с игроком и другими машинами
    const body = new CANNON.Body({
        mass: 800,
        shape: new CANNON.Box(new CANNON.Vec3(cfg.body.w / 2, 0.5, cfg.body.l / 2)),
        linearDamping: 0.1
    });
    body.linearFactor.set(1, 0, 1);
    body.angularFactor.set(0, 0, 0);
    body.allowSleep = false;
    world.addBody(body);

    body.isTraffic = true;
    const t = { body, group: model.group, cfg, along: 0, road: 0, lane: 0, axis: 'z', dir: 1, speed: 10, heading: 0, turn: null };
    placeTraffic(t, px, pz);
    traffic.push(t);
}

function clearTraffic() {
    for (const t of traffic) {
        scene.remove(t.group);
        disposeCar(t.group);
        world.removeBody(t.body);
    }
    traffic.length = 0;
}

// Меняет число машин трафика на лету: добавляет новые или убирает лишние
function setTrafficCount(n) {
    if (!car) return;
    while (traffic.length < n) spawnTraffic(car.body.position.x, car.body.position.z);
    while (traffic.length > n) {
        const t = traffic.pop();
        scene.remove(t.group);
        disposeCar(t.group);
        world.removeBody(t.body);
    }
}

// Начало поворота: кривая Безье от текущей точки через центр перекрестка к полосе новой дороги.
function beginTurn(t, crossing) {
    const b = t.body;
    const p0 = { x: b.position.x, z: b.position.z };
    const newAxis = t.axis === 'z' ? 'x' : 'z';
    const newDir = Math.random() < 0.5 ? -1 : 1;
    // Центр перекрестка: поперечная линия (crossing) и текущая дорога (road)
    const c = t.axis === 'z' ? { x: t.road, z: crossing } : { x: crossing, z: t.road };
    const lane = laneFor(newAxis, newDir);
    const p2 = newAxis === 'z'
        ? { x: crossing + lane, z: c.z + newDir * TURN_LEN }
        : { x: c.x + newDir * TURN_LEN, z: crossing + lane };
    const len = Math.hypot(c.x - p0.x, c.z - p0.z) + Math.hypot(p2.x - c.x, p2.z - c.z);
    t.turn = { p0, c, p2, u: 0, len, newAxis, newDir, crossing };
}

// Шаг поворота: скорость вдоль касательной кривой + коррекция к точке кривой
function stepTurn(t, dt) {
    const T = t.turn;
    const b = t.body;
    T.u = Math.min(1, T.u + (t.speed * dt) / T.len);
    const u = T.u;
    const k0 = (1 - u) * (1 - u);
    const k1 = 2 * (1 - u) * u;
    const k2 = u * u;
    const tx = k0 * T.p0.x + k1 * T.c.x + k2 * T.p2.x;
    const tz = k0 * T.p0.z + k1 * T.c.z + k2 * T.p2.z;

    // Касательная кривой (направление движения), нормируем и умножаем на скорость
    const dx = 2 * (1 - u) * (T.c.x - T.p0.x) + 2 * u * (T.p2.x - T.c.x);
    const dz = 2 * (1 - u) * (T.c.z - T.p0.z) + 2 * u * (T.p2.z - T.c.z);
    const dl = Math.hypot(dx, dz) || 1;
    const vx = (dx / dl) * t.speed + (tx - b.position.x) * 6;
    const vz = (dz / dl) * t.speed + (tz - b.position.z) * 6;
    b.velocity.set(vx, 0, vz);

    // Курс следует за направлением движения, поворот сглажен
    const target = Math.atan2(vx, vz);
    t.heading = lerpAngle(t.heading, target, 1 - Math.exp(-10 * dt));
    b.quaternion.setFromEuler(0, t.heading, 0);

    if (T.u >= 1) {
        t.axis = T.newAxis;
        t.dir = T.newDir;
        t.road = T.crossing;
        t.lane = laneFor(t.axis, t.dir);
        t.along = t.axis === 'z' ? b.position.z : b.position.x;
        t.turn = null;
    }
}

// Управление трафиком: физика тянет машину к скорости и полосе, удары её сдвигают,
// а потом она возвращается в поток. Повороты на перекрестках выбираются случайно.
function stepTraffic(dt) {
    const p = car ? car.body.position : { x: 0, z: 0 };
    for (const t of traffic) {
        const b = t.body;

        if (t.turn) {
            stepTurn(t, dt);
        } else {
            const alongPos = t.axis === 'z' ? b.position.z : b.position.x;
            const latPos = t.axis === 'z' ? b.position.x : b.position.z;
            const prevK = Math.floor(t.along / CROSS);
            t.along = alongPos;
            const nowK = Math.floor(t.along / CROSS);

            // Пересекли линию перекрестка: с шансом начинаем поворот на поперечную дорогу
            if (prevK !== nowK && Math.random() < 0.35) {
                beginTurn(t, Math.max(prevK, nowK) * CROSS);
                stepTurn(t, dt);
            } else {
                // Скорость: вдоль дороги — к желаемой, поперек — пружина к полосе
                const want = t.dir * t.speed;
                const vAlong = t.axis === 'z' ? b.velocity.z : b.velocity.x;
                const newAlong = vAlong + (want - vAlong) * Math.min(1, dt * 3);
                const newLat = clamp((t.road + t.lane - latPos) * 3.5, -8, 8);
                if (t.axis === 'z') b.velocity.set(newLat, 0, newAlong);
                else b.velocity.set(newAlong, 0, newLat);

                t.heading = lerpAngle(t.heading, headingOf(t), 1 - Math.exp(-12 * dt));
                b.quaternion.setFromEuler(0, t.heading, 0);
            }
        }

        // Далеко от игрока: переносим машину в новое место впереди
        const dist = Math.hypot(b.position.x - p.x, b.position.z - p.z);
        if (dist > 320) placeTraffic(t, p.x, p.z);
    }
}

function syncTrafficMesh() {
    for (const t of traffic) {
        t.group.position.set(t.body.position.x, 0, t.body.position.z);
        t.group.rotation.y = t.heading;
    }
}


// ============================================================
//  Камера: вид сверху с легким наклоном, зум от скорости
// ============================================================

const camTarget = new THREE.Vector3();

function updateCamera(dt) {
    const p = car.body.position;
    const k = clamp(Math.abs(car.speed) / car.cfg.maxSpeed, 0, 1.2);
    const camK = settings.camera / 100;
    const back = (11 + k * 9) * camK;     // на скорости камера отъезжает дальше
    const up = (14 + k * 8) * camK;       // и поднимается выше
    const s = Math.sin(car.theta);
    const c = Math.cos(car.theta);

    camTarget.set(p.x - s * back, up, p.z - c * back);
    camera.position.lerp(camTarget, 1 - Math.exp(-5 * dt));
    if (shake > 0.001) {
        camera.position.x += rand(-1, 1) * shake * 0.6;
        camera.position.z += rand(-1, 1) * shake * 0.6;
        shake *= Math.exp(-6 * dt);
    }
    camera.lookAt(p.x + s * 4, 0, p.z + c * 4);

    // Тень от солнца следует за машиной
    sun.target.position.set(p.x, 0, p.z);
    sun.position.set(p.x - 30, 60, p.z - 30);
}


// ============================================================
//  Частицы: дым, пыль и искры (мягкие спрайты, пул с учетом активных)
// ============================================================

class Particles {
    constructor(texture, color, size, max, opacity = 0.55) {
        this.max = max;
        this.next = 0;
        this.active = 0;   // сколько частиц сейчас живут: если 0, геометрию не пересылаем
        this.pos = new Float32Array(max * 3);
        this.vel = new Float32Array(max * 3);
        this.life = new Float32Array(max);
        for (let k = 0; k < max; k++) this.pos[k * 3 + 1] = -100;

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
        const mat = new THREE.PointsMaterial({
            map: texture, color, size, transparent: true, opacity,
            depthWrite: false, alphaTest: 0.01
        });
        this.points = new THREE.Points(geo, mat);
        this.points.frustumCulled = false;
        scene.add(this.points);
    }

    // Берем следующий слот по кругу (старые частицы вытесняются)
    emit(x, y, z, vx, vy, vz, life) {
        const k = this.next;
        this.next = (this.next + 1) % this.max;
        this.active++;
        this.pos[k * 3] = x;
        this.pos[k * 3 + 1] = y;
        this.pos[k * 3 + 2] = z;
        this.vel[k * 3] = vx;
        this.vel[k * 3 + 1] = vy;
        this.vel[k * 3 + 2] = vz;
        this.life[k] = life;
    }

    update(dt) {
        if (this.active === 0) return;
        let alive = 0;
        for (let k = 0; k < this.max; k++) {
            if (this.life[k] <= 0) continue;
            this.life[k] -= dt;
            if (this.life[k] <= 0) {
                this.pos[k * 3 + 1] = -100;   // прячем умершую частицу
                continue;
            }
            alive++;
            const drag = 1 - 1.5 * dt;
            this.vel[k * 3] *= drag;
            this.vel[k * 3 + 2] *= drag;
            this.pos[k * 3] += this.vel[k * 3] * dt;
            this.pos[k * 3 + 1] += this.vel[k * 3 + 1] * dt;
            this.pos[k * 3 + 2] += this.vel[k * 3 + 2] * dt;
        }
        this.active = alive;
        this.points.geometry.attributes.position.needsUpdate = true;
    }
}

const smoke = new Particles(smokeTex, 0xcfd8dc, 3.2, COARSE ? 200 : 400, 0.5);
const dust = new Particles(dustTex, 0xffffff, 2.6, 150, 0.45);
const sparks = new Particles(smokeTex, 0xffd54f, 1.6, 100, 0.9);

function emitEffects(dt) {
    const { cfg, body } = car;
    const speed = Math.abs(car.speed);
    const s = Math.sin(car.theta);
    const c = Math.cos(car.theta);
    const jitter = () => rand(-0.6, 0.6);
    const fx = settings.particles;

    // Позиции задних колес
    const rearX = body.position.x - s * cfg.body.l / 2;
    const rearZ = body.position.z - c * cfg.body.l / 2;
    const half = cfg.body.w / 2;

    // Дым и следы при дрифте, ручнике или резком старте
    const launching = input.up && speed < 5;
    if (car.drifting || launching) {
        for (const side of [-1, 1]) {
            const wx = rearX + c * side * half;
            const wz = rearZ - s * side * half;
            if (fx && Math.random() < 0.6) {
                smoke.emit(wx, 0.3, wz, jitter() - s * 2, 0.6, jitter() - c * 2, 0.9);
            }
        }
        // След от шин: не чаще, чем раз в 0.04 с, чтобы не забивать пул
        car.skidTimer -= dt;
        if (settings.skids && car.skidTimer <= 0 && car.drifting) {
            car.skidTimer = 0.04;
            for (const side of [-1, 1]) {
                placeSkid(rearX + c * side * half, rearZ - s * side * half, car.theta);
            }
        }
    }

    // Пыль при съезде с дороги на обочину
    if (fx && speed > 6 && !onRoad(body.position.x, body.position.z) && Math.random() < 0.5) {
        dust.emit(rearX, 0.2, rearZ, jitter(), 0.4, jitter(), 0.7);
    }
}


// ============================================================
//  Звук: Web Audio API, без внешних файлов
// ============================================================

let audio = null;
let soundOn = true;

function ensureAudio() {
    if (audio) {
        if (audio.ctx.state === 'suspended') audio.ctx.resume();
        return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;

    const ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = 0;   // включается в applyAudioState, когда начинаем играть
    master.connect(ctx.destination);

    // Мотор: пилообразная волна через фильтр. Тон растет со скоростью.
    const engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 40;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 400;
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0.05;
    engine.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    engine.start();

    // Визг шин: полосовой фильтр над шумом
    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    noise.loop = true;
    const squealFilter = ctx.createBiquadFilter();
    squealFilter.type = 'bandpass';
    squealFilter.frequency.value = 1800;
    squealFilter.Q.value = 5;
    const squealGain = ctx.createGain();
    squealGain.gain.value = 0;
    noise.connect(squealFilter);
    squealFilter.connect(squealGain);
    squealGain.connect(master);
    noise.start();

    audio = { ctx, master, engine, engineFilter, engineGain, squealGain, noiseBuf, suspendTimer: 0 };
}

// Звук только в игре. В гараже и на паузе глушим и приостанавливаем аудиоконтекст.
function applyAudioState() {
    if (!audio) return;
    clearTimeout(audio.suspendTimer);
    const playing = state === 'playing';
    audio.master.gain.setTargetAtTime(playing && soundOn ? 0.3 * settings.master / 100 : 0, audio.ctx.currentTime, 0.05);
    if (playing) {
        if (audio.ctx.state === 'suspended') audio.ctx.resume();
    } else {
        audio.suspendTimer = setTimeout(() => {
            if (state !== 'playing' && audio) audio.ctx.suspend();
        }, 300);
    }
}

function updateAudio() {
    if (!audio || !car) return;
    const t = audio.ctx.currentTime;
    const kmh = Math.abs(car.speed) * 3.6;
    audio.engine.frequency.setTargetAtTime(40 + kmh * 1.3, t, 0.1);
    audio.engineFilter.frequency.setTargetAtTime(300 + kmh * 12, t, 0.1);
    audio.engineGain.gain.setTargetAtTime((input.up ? 0.08 : 0.04) * settings.engine / 100, t, 0.1);

    // Визг только при заносе на заметной скорости
    const slip = clamp((Math.abs(car.lat) - 3) / 8, 0, 1) * (Math.abs(car.speed) > 6 ? 1 : 0);
    audio.squealGain.gain.setTargetAtTime(slip * 0.18 * settings.tires / 100, t, 0.05);
}

// Звук удара: короткая вспышка шума через фильтр, громкость зависит от силы удара
function playImpact(strength) {
    if (!audio || state !== 'playing' || settings.impacts === 0) return;
    const ctx = audio.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = audio.noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(120, t + 0.25);
    const gain = ctx.createGain();
    const volume = clamp(strength, 0.15, 1) * 0.9 * settings.impacts / 100;
    gain.gain.setValueAtTime(Math.max(volume, 0.001), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    src.start(t, Math.random() * 1.5, 0.35);
}

function toggleSound() {
    soundOn = !soundOn;
    applyAudioState();
    updateSoundLabel();
}

function updateSoundLabel() {
    $('sound-btn').textContent = `Звук: ${soundOn ? 'вкл' : 'выкл'}`;
}


// ============================================================
//  Мини-карта и HUD
// ============================================================

const mmCanvas = $('minimap');
const mm = mmCanvas.getContext('2d');
const MM_RANGE = 110;   // сколько метров видно в каждую сторону

function drawMinimap() {
    const w = mmCanvas.width;
    const h = mmCanvas.height;
    const scale = w / (MM_RANGE * 2);
    const cx = car.body.position.x;
    const cz = car.body.position.z;
    const toX = x => (x - cx) * scale + w / 2;
    const toY = z => (z - cz) * scale + h / 2;

    mm.fillStyle = '#0b1420';
    mm.fillRect(0, 0, w, h);

    // Дороги: линии по всем перекресткам
    mm.strokeStyle = '#3a4a5c';
    mm.lineWidth = Math.max(2, ROAD_W * scale);
    mm.beginPath();
    for (let X = Math.floor((cx - MM_RANGE) / CROSS) * CROSS; X <= cx + MM_RANGE; X += CROSS) {
        mm.moveTo(toX(X), 0);
        mm.lineTo(toX(X), h);
    }
    for (let Z = Math.floor((cz - MM_RANGE) / CROSS) * CROSS; Z <= cz + MM_RANGE; Z += CROSS) {
        mm.moveTo(0, toY(Z));
        mm.lineTo(w, toY(Z));
    }
    mm.stroke();

    // Трафик: серые точки
    mm.fillStyle = '#90a4ae';
    for (const t of traffic) {
        const x = toX(t.body.position.x);
        const y = toY(t.body.position.z);
        if (x >= 0 && x <= w && y >= 0 && y <= h) mm.fillRect(x - 2, y - 2, 4, 4);
    }

    // Машина игрока: стрелка по курсу
    mm.save();
    mm.translate(w / 2, h / 2);
    mm.rotate(-car.theta);
    mm.fillStyle = '#00e5ff';
    mm.beginPath();
    mm.moveTo(0, 7);
    mm.lineTo(-5, -5);
    mm.lineTo(5, -5);
    mm.closePath();
    mm.fill();
    mm.restore();
}

function formatDistance(m) {
    return m >= 1000 ? `${(m / 1000).toFixed(2)} км` : `${Math.round(m)} м`;
}

function updateHud() {
    setHud('speed', String(Math.round(Math.abs(car.speed) * 3.6)));
    setHud('dist', formatDistance(car.distance));
    setHud('score', String(Math.floor(car.score)));
    hudEl.drift.classList.toggle('hidden', !car.drifting);
}


// ============================================================
//  Цикл дня и ночи
// ============================================================

let dayK = 1;                 // 1 — день, 0 — ночь
let nightTarget = false;      // режим, который выбран в меню

function updateDayNight(dt) {
    dayK = lerp(dayK, nightTarget ? 0 : 1, 1 - Math.exp(-3 * dt));
    const night = 1 - dayK;

    scene.background.lerpColors(SKY_NIGHT, SKY_DAY, dayK);
    scene.fog.color.copy(scene.background);

    sun.intensity = lerp(0.15, 1.6, dayK);
    hemi.intensity = lerp(0.35, 0.9, dayK);
    renderer.toneMappingExposure = lerp(0.85, 1.0, dayK);

    // Ночью светятся неон, окна, фонари и пятна света на асфальте
    for (const m of MAT.neon) m.emissiveIntensity = lerp(2.2, 0.35, dayK);
    MAT.windows.emissiveIntensity = lerp(1.6, 0.05, dayK);
    MAT.lamp.emissiveIntensity = lerp(3, 0.2, dayK);
    MAT.lightPool.opacity = lerp(0, 0.85, night);

    // Bloom сильнее ночью: неон и фонари «светятся» ореолом
    if (bloom) bloom.strength = lerp(0.2, 0.75, night);

    if (car) {
        car.headSpot.intensity = lerp(4, 0, dayK);
        for (const m of car.tailMats) m.emissiveIntensity = car.brake ? 3 : 0.6;
    }
}


// ============================================================
//  Состояния игры: гараж, игра, пауза
// ============================================================

let state = 'menu';           // menu | playing | paused
let best = loadBest();
let acc = 0;                  // накопитель времени для физики

function loadBest() {
    try {
        return Number(localStorage.getItem('car-best')) || 0;
    } catch (e) {
        return 0;
    }
}

function saveBest() {
    saveProgress();
    if (!car) return;
    best = Math.max(best, Math.floor(car.score));
    try {
        localStorage.setItem('car-best', String(best));
    } catch (e) {
        // хранилище недоступно: рекорд просто не сохранится
    }
}

function resetWorld() {
    for (const key of [...chunks.keys()]) unloadChunk(key);
    clearTraffic();
    if (car) {
        scene.remove(car.group);
        disposeCar(car.group);
        world.removeBody(car.body);
        car = null;
    }
    // Следы от прошлой игры стираем
    for (let i = 0; i < SKID_MAX; i++) {
        skids.setMatrixAt(i, ZERO_SCALE);
        skidLife[i] = 0;
    }
    skids.instanceMatrix.needsUpdate = true;
    acc = 0;
    shake = 0;
}

function showScreens() {
    $('garage').classList.toggle('hidden', state !== 'menu' || settingsOpen || achOpen);
    $('hud').classList.toggle('hidden', state === 'menu');
    $('pause').classList.toggle('hidden', state !== 'paused' || settingsOpen || achOpen);
    $('settings').classList.toggle('hidden', !settingsOpen);
    $('achievements').classList.toggle('hidden', !achOpen);
    // Круг за курсором (js/cursor.js) прячем на время заезда, в меню и на паузе он виден
    document.documentElement.classList.toggle('cursor-dot-off', state === 'playing');
    applyAudioState();
}

function startGame() {
    ensureAudio();
    resetWorld();
    car = createCar(selection.type, selection.color);
    beginRun();
    // Стартуем на перекрестке в начале координат, чанки и трафик создаем сразу
    updateChunks(car.body.position.x, car.body.position.z, Infinity);
    setTrafficCount(settings.traffic);
    state = 'playing';
    showScreens();
    updateNightLabels();
}

function togglePause() {
    if (state === 'playing') {
        state = 'paused';
        saveProgress();
    } else if (state === 'paused') {
        state = 'playing';
    } else {
        return;
    }
    showScreens();
}

function restartGame() {
    saveBest();
    startGame();
}

function backToGarage() {
    saveBest();
    resetWorld();
    state = 'menu';
    showScreens();
    updateGarage();
}

function toggleNight() {
    nightTarget = !nightTarget;
    updateNightLabels();
    updateGarage();
}

function updateNightLabels() {
    const label = `Ночь: ${nightTarget ? 'вкл' : 'выкл'}`;
    $('night-btn').textContent = label;
    $('pause-night-btn').textContent = label;
}


// ============================================================
//  Гараж: выбор машины и цвета
// ============================================================

const selection = { type: 'sport', color: CARS.sport.defaultColor };

function buildGarage() {
    $('car-list').innerHTML = CAR_TYPES.map(type => {
        const cfg = CARS[type];
        return `
        <button type="button" class="car-card" data-type="${type}">
            <div class="car-card_img"></div>
            <div class="car-card_name">${cfg.name}</div>
            <div class="car-card_desc">${cfg.desc}</div>
            ${Object.entries(cfg.stats).map(([key, value]) => `
                <div class="stat">
                    <span>${STAT_LABELS[key]}</span>
                    <div class="bar"><i style="width:${value * 10}%"></i></div>
                </div>`).join('')}
        </button>`;
    }).join('');

    $('car-list').querySelectorAll('.car-card').forEach(btn => {
        btn.addEventListener('click', () => {
            selection.type = btn.dataset.type;
            selection.color = CARS[selection.type].defaultColor;
            updateGarage();
        });
    });

    $('colors').innerHTML = COLORS.map(c =>
        `<button type="button" class="swatch" data-color="${c}" style="background:${c}" aria-label="Цвет ${c}"></button>`
    ).join('');
    $('colors').querySelectorAll('.swatch').forEach(btn => {
        btn.addEventListener('click', () => {
            selection.color = btn.dataset.color;
            updateGarage();
        });
    });

    updateGarage();
}

function updateGarage() {
    document.querySelectorAll('.car-card').forEach(btn => {
        const type = btn.dataset.type;
        const selected = type === selection.type;
        btn.classList.toggle('selected', selected);
        // Иллюстрация в выбранном цвете; у остальных — цвет по умолчанию
        btn.querySelector('.car-card_img').innerHTML = carSvg(type, selected ? selection.color : CARS[type].defaultColor);
    });
    document.querySelectorAll('.swatch').forEach(b => b.classList.toggle('selected', b.dataset.color === selection.color));
    $('best').textContent = best;
    updateNightLabels();
}


// ============================================================
//  Ввод: клавиатура и касания
// ============================================================

const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'hand',
    ShiftLeft: 'drift', ShiftRight: 'drift'
};

window.addEventListener('keydown', e => {
    const action = KEYMAP[e.code];
    if (action) {
        input[action] = true;
        if (state === 'playing') e.preventDefault();   // не прокручиваем страницу
    }
    if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) {
        if (achOpen) closeAchievements();
        else if (settingsOpen) closeSettings();
        else togglePause();
    }
});

window.addEventListener('keyup', e => {
    const action = KEYMAP[e.code];
    if (action) input[action] = false;
});

// Если окно потеряло фокус, сбрасываем зажатые клавиши
window.addEventListener('blur', () => {
    Object.keys(input).forEach(k => (input[k] = false));
});

// Экранные кнопки: зажатие = нажатие
document.querySelectorAll('.touch-btn').forEach(btn => {
    const key = btn.dataset.key;
    const press = e => {
        e.preventDefault();
        input[key] = true;
        btn.classList.add('pressed');
    };
    const release = e => {
        e.preventDefault();
        input[key] = false;
        btn.classList.remove('pressed');
    };
    btn.addEventListener('pointerdown', press);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => btn.addEventListener(t, release));
});

if (COARSE) {
    document.body.classList.add('touch');
}


// ============================================================
//  Достижения
// ============================================================

const PROGRESS_KEY = 'car-progress';

// Прогресс хранится в localStorage: полученные достижения, накопленная статистика и лучшие результаты поездок
function emptyProgress() {
    return {
        unlocked: {},   // id достижения -> время получения
        total: { runs: 0, distance: 0, driftTime: 0, nearMisses: 0, crashes: 0, nightDistance: 0, parkedHits: 0 },
        best: { distance: 0, speed: 0, driftStreak: 0, score: 0, crashes: 0, cleanDistance: 0, offroad: 0 },
        cars: {}        // тип машины -> true, если на ней ездили
    };
}

// Загрузка с проверкой: берем только числа и известные ключи
function loadProgress() {
    let saved = {};
    try {
        saved = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}') || {};
    } catch (e) {
        saved = {};
    }
    const p = emptyProgress();
    if (saved.unlocked && typeof saved.unlocked === 'object') {
        for (const [id, ts] of Object.entries(saved.unlocked)) {
            if (typeof ts === 'number') p.unlocked[id] = ts;
        }
    }
    for (const group of ['total', 'best']) {
        for (const key of Object.keys(p[group])) {
            const v = saved[group] && saved[group][key];
            if (typeof v === 'number' && isFinite(v) && v >= 0) p[group][key] = v;
        }
    }
    if (saved.cars && typeof saved.cars === 'object') {
        for (const type of CAR_TYPES) if (saved.cars[type] === true) p.cars[type] = true;
    }
    return p;
}

let progress = loadProgress();

function saveProgress() {
    try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch (e) {
        // хранилище недоступно: прогресс не сохранится
    }
}

// Счетчики текущей поездки (не сохраняются)
const run = { driftStreak: 0, crashes: 0, crashCd: 0, cleanDistance: 0, offroad: 0, prevDistance: 0, saveTimer: 0, checkTimer: 0 };

const fmtDist = v => (v >= 1000 ? `${(v / 1000).toFixed(1)} км` : `${Math.round(v)} м`);
const fmtSpeed = v => `${Math.round(v)} км/ч`;
const fmtTime = v => `${Math.round(v)} с`;
const fmtCount = v => String(Math.floor(v));

// Список достижений: value() возвращает текущее значение, target — цель
const ACHIEVEMENTS = [
    { id: 'first_run', icon: '🏁', title: 'Первый выезд', desc: 'Начните первую поездку', target: 1, value: () => progress.total.runs, fmt: fmtCount },
    { id: 'km1', icon: '🛣️', title: 'Первый километр', desc: 'Проедьте 1 км за одну поездку', target: 1000, value: () => progress.best.distance, fmt: fmtDist },
    { id: 'km5', icon: '🧭', title: 'Марафонец', desc: 'Проедьте 5 км за одну поездку', target: 5000, value: () => progress.best.distance, fmt: fmtDist },
    { id: 'total20', icon: '🚚', title: 'Дальнобойщик', desc: 'Проедьте 20 км за все поездки', target: 20000, value: () => progress.total.distance, fmt: fmtDist },
    { id: 'speed100', icon: '⚡', title: 'Сотка', desc: 'Разгонитесь до 100 км/ч', target: 100, value: () => progress.best.speed, fmt: fmtSpeed },
    { id: 'speed150', icon: '🚀', title: 'Скоростной', desc: 'Разгонитесь до 150 км/ч', target: 150, value: () => progress.best.speed, fmt: fmtSpeed },
    { id: 'drift3', icon: '🌀', title: 'Первый занос', desc: 'Держите дрифт 3 секунды подряд', target: 3, value: () => progress.best.driftStreak, fmt: fmtTime },
    { id: 'drift10', icon: '👑', title: 'Король заноса', desc: 'Держите дрифт 10 секунд подряд', target: 10, value: () => progress.best.driftStreak, fmt: fmtTime },
    { id: 'drift_total', icon: '🔥', title: 'Резина горит', desc: 'Суммарно 120 секунд в дрифте', target: 120, value: () => progress.total.driftTime, fmt: fmtTime },
    { id: 'score500', icon: '⭐', title: 'Первые очки', desc: 'Наберите 500 очков за поездку', target: 500, value: () => progress.best.score, fmt: fmtCount },
    { id: 'score3000', icon: '🏆', title: 'Мастер', desc: 'Наберите 3000 очков за поездку', target: 3000, value: () => progress.best.score, fmt: fmtCount },
    { id: 'crash5', icon: '💥', title: 'Аварийщик', desc: '5 серьёзных столкновений за поездку', target: 5, value: () => progress.best.crashes, fmt: fmtCount },
    { id: 'parked', icon: '🅿️', title: 'Не по правилам', desc: 'Собейте припаркованную машину', target: 1, value: () => progress.total.parkedHits, fmt: fmtCount },
    { id: 'near15', icon: '😅', title: 'На волоске', desc: 'Проскочите мимо трафика на скорости 15 раз', target: 15, value: () => progress.total.nearMisses, fmt: fmtCount },
    { id: 'night', icon: '🌙', title: 'Ночной гонщик', desc: 'Проедьте 1 км ночью', target: 1000, value: () => progress.total.nightDistance, fmt: fmtDist },
    { id: 'clean', icon: '✨', title: 'Чистая езда', desc: 'Проедьте 1 км без столкновений', target: 1000, value: () => progress.best.cleanDistance, fmt: fmtDist },
    { id: 'offroad', icon: '🌿', title: 'Любитель бездорожья', desc: 'Проедьте 300 м вне дороги за поездку', target: 300, value: () => progress.best.offroad, fmt: fmtDist },
    { id: 'collector', icon: '🚗', title: 'Коллекционер', desc: 'Прокатитесь на всех машинах', target: CAR_TYPES.length, value: () => Object.keys(progress.cars).length, fmt: fmtCount }
];

// Начало поездки: обнуляем счетчики поездки и записываем машину
function beginRun() {
    run.driftStreak = 0;
    run.crashes = 0;
    run.crashCd = 0;
    run.cleanDistance = 0;
    run.offroad = 0;
    run.prevDistance = 0;
    run.saveTimer = 0;
    run.checkTimer = 0;
    progress.total.runs++;
    progress.cars[selection.type] = true;
    saveProgress();
    checkAchievements();
}

// Серьёзный удар: считаем не чаще раза в секунду, чтобы долгий контакт не накручивал счетчик
function registerCrash(other) {
    if (run.crashCd > 0) return;
    run.crashCd = 1;
    run.crashes++;
    run.cleanDistance = 0;
    progress.total.crashes++;
    progress.best.crashes = Math.max(progress.best.crashes, run.crashes);
    if (other && other.isParked) progress.total.parkedHits++;
}

// Обновление статистики каждый кадр во время игры
function trackProgress(dt) {
    const delta = car.distance - run.prevDistance;
    run.prevDistance = car.distance;
    const kmh = Math.abs(car.speed) * 3.6;
    const p = progress;

    run.crashCd = Math.max(0, run.crashCd - dt);
    p.total.distance += delta;
    p.best.distance = Math.max(p.best.distance, car.distance);
    p.best.speed = Math.max(p.best.speed, kmh);
    p.best.score = Math.max(p.best.score, car.score);

    // Дрифт: серия подряд и суммарное время
    if (car.drifting) {
        run.driftStreak += dt;
        p.total.driftTime += dt;
    } else {
        run.driftStreak = 0;
    }
    p.best.driftStreak = Math.max(p.best.driftStreak, run.driftStreak);

    // Расстояние без аварий и вне дороги
    run.cleanDistance += delta;
    p.best.cleanDistance = Math.max(p.best.cleanDistance, run.cleanDistance);
    if (!onRoad(car.body.position.x, car.body.position.z)) {
        run.offroad += delta;
        p.best.offroad = Math.max(p.best.offroad, run.offroad);
    }

    // Ночью: учитываем только когда игра в ночном режиме
    if (dayK < 0.35) p.total.nightDistance += delta;

    // Близкие проезды мимо трафика на скорости (не считаем, если только что ударились)
    if (kmh > 54 && car.hitTimer <= 0) {
        const cp = car.body.position;
        for (const t of traffic) {
            t.nearTimer = Math.max(0, (t.nearTimer || 0) - dt);
            if (t.nearTimer > 0) continue;
            if (Math.hypot(t.body.position.x - cp.x, t.body.position.z - cp.z) < 4.0) {
                p.total.nearMisses++;
                t.nearTimer = 4;
            }
        }
    }

    // Проверка достижений 4 раза в секунду, сохранение раз в 5 секунд
    run.checkTimer -= dt;
    if (run.checkTimer <= 0) {
        run.checkTimer = 0.25;
        checkAchievements();
    }
    run.saveTimer -= dt;
    if (run.saveTimer <= 0) {
        run.saveTimer = 5;
        saveProgress();
    }
}

function checkAchievements() {
    for (const def of ACHIEVEMENTS) {
        if (!progress.unlocked[def.id] && def.value() >= def.target) unlockAchievement(def);
    }
}

function unlockAchievement(def) {
    progress.unlocked[def.id] = Date.now();
    saveProgress();
    showToast(def);
    playChime();
    if (achOpen) renderAchievements();
}

// Всплывающее уведомление о новом достижении
function showToast(def) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span class="toast-icon">${def.icon}</span>` +
        `<span class="toast-text"><b>Достижение получено</b><span>${def.title}</span></span>`;
    $('toasts').appendChild(el);
    setTimeout(() => el.classList.add('out'), 4200);
    setTimeout(() => el.remove(), 4800);
}

// Короткий мелодичный сигнал: две ноты подряд
function playChime() {
    if (!audio || state !== 'playing' || settings.master === 0) return;
    const ctx = audio.ctx;
    const t = ctx.currentTime;
    [[660, 0], [990, 0.12]].forEach(([freq, delay]) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t + delay);
        gain.gain.exponentialRampToValueAtTime(0.35, t + delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + delay + 0.35);
        osc.connect(gain);
        gain.connect(audio.master);
        osc.start(t + delay);
        osc.stop(t + delay + 0.4);
    });
}

// Экран достижений
let achOpen = false;

function renderAchievements() {
    const done = ACHIEVEMENTS.filter(a => progress.unlocked[a.id]).length;
    $('ach-summary').textContent = `Открыто ${done} из ${ACHIEVEMENTS.length}`;
    $('ach-body').innerHTML = ACHIEVEMENTS.map(a => {
        const unlocked = Boolean(progress.unlocked[a.id]);
        const value = Math.min(a.value(), a.target);
        const pctValue = Math.round(value / a.target * 100);
        const status = unlocked ? 'Получено' : `${a.fmt(value)} / ${a.fmt(a.target)}`;
        return `
        <div class="ach-card${unlocked ? ' unlocked' : ''}">
            <div class="ach-icon">${a.icon}</div>
            <div class="ach-info">
                <div class="ach-title">${a.title}</div>
                <div class="ach-desc">${a.desc}</div>
                <div class="ach-progress">
                    <div class="ach-bar"><i style="width:${unlocked ? 100 : pctValue}%"></i></div>
                    <span>${status}</span>
                </div>
            </div>
        </div>`;
    }).join('');
}

function openAchievements() {
    achOpen = true;
    renderAchievements();
    showScreens();
    $('ach-close').focus();
}

function closeAchievements() {
    achOpen = false;
    showScreens();
}

function resetProgress() {
    if (!window.confirm('Сбросить все достижения и статистику?')) return;
    progress = emptyProgress();
    saveProgress();
    renderAchievements();
}

$('ach-btn').addEventListener('click', openAchievements);
$('pause-ach-btn').addEventListener('click', openAchievements);
$('ach-close').addEventListener('click', closeAchievements);
$('ach-reset').addEventListener('click', resetProgress);

// Прогресс сохраняем и при закрытии вкладки
window.addEventListener('pagehide', saveProgress);


// ============================================================
//  Окно настроек
// ============================================================

let settingsOpen = false;   // открыто ли окно настроек (поверх гаража или паузы)

// Схема настроек: из неё строится интерфейс. Чтобы добавить параметр, достаточно дописать сюда.
const pct = v => `${v}%`;
const SETTINGS_SCHEMA = [
    {
        title: 'Графика',
        items: [
            {
                key: 'quality', type: 'select', label: 'Качество', hint: 'Пресет меняет параметры ниже',
                options: [['low', 'Низкое'], ['medium', 'Среднее'], ['high', 'Высокое'], ['custom', 'Своё']]
            },
            { key: 'shadows', type: 'toggle', label: 'Тени' },
            {
                key: 'bloom', type: 'toggle', label: 'Свечение (bloom)',
                hint: COARSE ? 'Недоступно на телефонах' : 'Ореол у неона и фонарей, нагружает видеокарту'
            },
            { key: 'skids', type: 'toggle', label: 'Следы от шин' },
            { key: 'particles', type: 'toggle', label: 'Дым, пыль и искры' },
            {
                key: 'viewDistance', type: 'range', min: 1, max: 3, step: 1, label: 'Дальность прорисовки',
                hint: 'Больше красивее, но тяжелее', format: v => ['Близко', 'Средне', 'Далеко'][v - 1]
            },
            { key: 'renderScale', type: 'range', min: 50, max: 100, step: 5, label: 'Разрешение рендера', format: pct }
        ]
    },
    {
        title: 'Игра',
        items: [
            { key: 'traffic', type: 'range', min: 0, max: 30, step: 1, label: 'Количество трафика', format: v => (v === 0 ? 'Нет' : String(v)) },
            { key: 'camera', type: 'range', min: 70, max: 140, step: 5, label: 'Расстояние камеры', format: pct },
            { key: 'steer', type: 'range', min: 50, max: 150, step: 5, label: 'Чувствительность руля', format: pct },
            { key: 'minimap', type: 'toggle', label: 'Мини-карта' }
        ]
    },
    {
        title: 'Звук',
        items: [
            { key: 'master', type: 'range', min: 0, max: 100, step: 5, label: 'Общая громкость', format: pct },
            { key: 'engine', type: 'range', min: 0, max: 100, step: 5, label: 'Двигатель', format: pct },
            { key: 'tires', type: 'range', min: 0, max: 100, step: 5, label: 'Визг шин', format: pct },
            { key: 'impacts', type: 'range', min: 0, max: 100, step: 5, label: 'Удары', format: pct }
        ]
    }
];

const SETTING_ITEMS = Object.fromEntries(SETTINGS_SCHEMA.flatMap(s => s.items).map(i => [i.key, i]));

function renderSetting(item) {
    const id = `set-${item.key}`;
    let control = '';
    if (item.type === 'select') {
        control = `<select id="${id}" data-key="${item.key}">${item.options.map(([v, label]) => `<option value="${v}">${label}</option>`).join('')}</select>`;
    } else if (item.type === 'toggle') {
        control = `<label class="switch"><input type="checkbox" id="${id}" data-key="${item.key}"><span></span></label>`;
    } else {
        control = `<input type="range" id="${id}" data-key="${item.key}" min="${item.min}" max="${item.max}" step="${item.step}">` +
            `<span class="setting-value" id="${id}-value"></span>`;
    }
    const hint = item.hint ? `<span class="setting-hint">${item.hint}</span>` : '';
    return `
        <div class="setting-row">
            <label class="setting-label" for="${id}">${item.label}${hint}</label>
            <div class="setting-control">${control}</div>
        </div>`;
}

function buildSettings() {
    const body = $('settings-body');
    body.innerHTML = SETTINGS_SCHEMA.map(section =>
        `<div class="settings-section">${section.title}</div>${section.items.map(renderSetting).join('')}`
    ).join('');

    // Один обработчик на все элементы: ключ параметра берется из data-key
    body.addEventListener('input', e => {
        const el = e.target;
        const key = el.dataset.key;
        if (!key) return;
        const item = SETTING_ITEMS[key];
        const value = item.type === 'toggle' ? el.checked : item.type === 'range' ? Number(el.value) : el.value;
        onSettingChange(key, value);
    });
}

// Показывает текущие значения настроек в элементах интерфейса
function syncSettingsUi() {
    for (const item of Object.values(SETTING_ITEMS)) {
        const el = $(`set-${item.key}`);
        const value = settings[item.key];
        if (item.type === 'toggle') {
            el.checked = Boolean(value);
            if (item.key === 'bloom') el.disabled = COARSE;   // bloom доступен только на компьютере
        } else {
            el.value = String(value);
            if (item.type === 'range') $(`set-${item.key}-value`).textContent = item.format(value);
        }
    }
}

function onSettingChange(key, value) {
    if (key === 'quality') {
        settings.quality = value;
        if (value !== 'custom') Object.assign(settings, PRESETS[value]);
    } else {
        settings[key] = value;
        // Ручное изменение параметра графики превращает пресет в «Своё»
        if (GRAPHICS_KEYS.includes(key)) settings.quality = 'custom';
    }
    saveSettings();
    applySettings();
    syncSettingsUi();
}

function openSettings() {
    settingsOpen = true;
    syncSettingsUi();
    showScreens();
    $('settings-close').focus();
}

function closeSettings() {
    settingsOpen = false;
    showScreens();
}

function resetSettings() {
    Object.assign(settings, DEFAULT_SETTINGS);
    saveSettings();
    applySettings();
    syncSettingsUi();
}

$('settings-btn').addEventListener('click', openSettings);
$('pause-settings-btn').addEventListener('click', openSettings);
$('settings-close').addEventListener('click', closeSettings);
$('settings-reset').addEventListener('click', resetSettings);


// ============================================================
//  Кнопки интерфейса и предупреждение для телефонов
// ============================================================

// Выход на главный сайт: запоминаем секцию, которую он должен открыть сразу
document.querySelectorAll('[data-home-section]').forEach(link => {
    link.addEventListener('click', () => {
        try { sessionStorage.setItem('start-section', link.dataset.homeSection); } catch (e) { /* без хранилища откроется главная */ }
    });
});

$('start-btn').addEventListener('click', startGame);
$('night-btn').addEventListener('click', toggleNight);
$('pause-btn').addEventListener('click', togglePause);
$('resume-btn').addEventListener('click', togglePause);
$('restart-btn').addEventListener('click', restartGame);
$('pause-night-btn').addEventListener('click', toggleNight);
$('sound-btn').addEventListener('click', toggleSound);
$('to-garage-btn').addEventListener('click', backToGarage);

// На телефонах предупреждаем один раз за загрузку страницы
if (COARSE) {
    $('warn').classList.remove('hidden');
    $('warn-ok').addEventListener('click', () => $('warn').classList.add('hidden'));
}

buildGarage();
buildSettings();
applySettings();
updateSoundLabel();


// ============================================================
//  Главный цикл
// ============================================================

let last = performance.now();

function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (state === 'playing' && car) {
        // Физика идет с фиксированным шагом, независимо от частоты кадров
        acc += dt;
        while (acc >= PHYS_DT) {
            stepCar(PHYS_DT);
            stepTraffic(PHYS_DT);
            world.step(PHYS_DT);
            acc -= PHYS_DT;
        }

        syncCarMesh(dt);
        syncTrafficMesh();
        trackProgress(dt);
        syncMovers();
        updateChunks(car.body.position.x, car.body.position.z, 2);
        emitEffects(dt);
        updateCamera(dt);
        updateAudio();
        if (settings.minimap) drawMinimap();
        updateHud();
    }

    updateSkids(dt);
    updateDayNight(dt);
    smoke.update(dt);
    dust.update(dt);
    sparks.update(dt);

    // В гараже 3D не видно (его перекрывает экран меню), поэтому не рисуем
    if (state !== 'menu') {
        if (composer && settings.bloom) composer.render();
        else renderer.render(scene, camera);
    }
}

requestAnimationFrame(frame);
