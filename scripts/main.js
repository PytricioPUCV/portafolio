(function () {
    const canvas = document.getElementById('star-bg');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;
    // Celulares y equipos modestos: menos estrellas, sin sombras y a 30 fps
    const lowPower = window.innerWidth < 768 || (navigator.hardwareConcurrency || 8) <= 4;
    let width = 0;
    let height = 0;
    let stars = [];
    let comets = [];
    let shootingStars = [];
    let isPageVisible = !document.hidden;
    let running = false;
    let rafId = 0;
    let cometTimer;
    let shootingTimer;
    let frame = 0;

    function randomBetween(a, b) {
        return a + Math.random() * (b - a);
    }

    function isDarkMode() {
        return document.documentElement.getAttribute('data-theme') !== 'light';
    }

    function r_canvas() {
        const dpr = lowPower ? 1 : Math.min(window.devicePixelRatio || 1, 2);
        // En celular la barra del navegador cambia el alto al hacer scroll:
        // solo se recrean las estrellas si cambia el ancho, para que no salten
        const widthChanged = window.innerWidth !== width;
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (widthChanged || stars.length === 0) createStars();
    }

    // Campo de estrellas: titilan y se desplazan levemente con el scroll (parallax)
    function createStars() {
        const count = Math.min(lowPower ? 90 : 260, Math.round((width * height) / 7000));
        stars = [];
        for (let i = 0; i < count; i++) {
            const bright = Math.random() < 0.06;
            stars.push({
                x: Math.random() * width,
                y: Math.random() * height,
                r: bright ? randomBetween(1.2, 1.8) : randomBetween(0.3, 1.1),
                base: bright ? randomBetween(0.7, 1) : randomBetween(0.15, 0.6),
                speed: randomBetween(0.01, 0.04),
                phase: Math.random() * Math.PI * 2,
                depth: randomBetween(0.02, 0.12),
                bright
            });
        }
    }

    function drawStars() {
        const dark = isDarkMode();
        const scroll = reducedMotion ? 0 : window.scrollY;
        for (const s of stars) {
            const twinkle = reducedMotion ? 1 : 0.6 + 0.4 * Math.sin(frame * s.speed + s.phase);
            const y = (((s.y - scroll * s.depth) % height) + height) % height;
            let color, alpha, radius = s.r, glow = null, glowBlur = 0;
            if (dark) {
                color = '255, 255, 255';
                alpha = s.base * twinkle;
                if (s.bright && !lowPower) {
                    glow = 'rgba(0, 191, 255, 0.8)';
                    glowBlur = 6;
                }
            } else {
                // Cielo de día: índigo y azul, más grandes y opacas para leerse como estrellas (no como
                // polvo), con borde suave; las brillantes llevan halo azul como en el oscuro
                color = s.bright ? '0, 112, 240' : '67, 56, 202';
                radius = s.r * 1.5;
                alpha = Math.min(1, (0.35 + s.base * 0.8) * twinkle);
                if (!lowPower) {
                    glow = s.bright ? 'rgba(0, 112, 240, 0.6)' : 'rgba(67, 56, 202, 0.35)';
                    glowBlur = s.bright ? 8 : 3;
                }
            }
            ctx.beginPath();
            ctx.arc(s.x, y, radius, 0, 2 * Math.PI);
            ctx.fillStyle = `rgba(${color}, ${alpha})`;
            if (glow) {
                ctx.shadowColor = glow;
                ctx.shadowBlur = glowBlur;
            }
            ctx.fill();
            ctx.shadowBlur = 0;
        }
    }

    function createComet() {
        const angle = randomBetween(Math.PI / 4, Math.PI / 3);
        const speed = randomBetween(5, 9);
        return {
            x: randomBetween(width * 0.3, width * 1.05),
            y: -20,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            alpha: 1,
            trail: []
        };
    }

    function updateComets() {
        for (const comet of comets) {
            comet.trail.push({ x: comet.x, y: comet.y, alpha: comet.alpha });
            if (comet.trail.length > 40) comet.trail.shift();
            comet.x += comet.vx;
            comet.y += comet.vy;
            comet.alpha *= 0.985;
        }
        comets = comets.filter(c => c.y < height + 100 && c.alpha > 0.05);
    }

    function drawComets() {
        const dark = isDarkMode();
        const trailStart = dark ? { r: 0, g: 120, b: 255 } : { r: 30, g: 60, b: 190 };
        const trailEnd = dark ? { r: 0, g: 191, b: 255 } : { r: 0, g: 140, b: 255 };
        // En claro la cabeza es azul saturado (no blanca) y la estela es más opaca y ancha
        const trailAlpha = dark ? 0.25 : 0.5;
        const trailRadius = dark ? 3 : 3.5;

        for (const comet of comets) {
            for (let i = 0; i < comet.trail.length; i++) {
                const t = comet.trail[i];
                const ratio = i / comet.trail.length;
                const r = Math.round(trailStart.r + (trailEnd.r - trailStart.r) * ratio);
                const g = Math.round(trailStart.g + (trailEnd.g - trailStart.g) * ratio);
                const b = Math.round(trailStart.b + (trailEnd.b - trailStart.b) * ratio);
                const color = `rgb(${r},${g},${b})`;
                ctx.save();
                ctx.globalAlpha = t.alpha * trailAlpha * ratio;
                ctx.beginPath();
                ctx.arc(t.x, t.y, trailRadius, 0, 2 * Math.PI);
                ctx.fillStyle = color;
                if (!lowPower) {
                    ctx.shadowColor = color;
                    ctx.shadowBlur = 8;
                }
                ctx.fill();
                ctx.restore();
            }
            ctx.save();
            // En claro la cabeza se desvanece más despacio (raíz del alfa) para leerse como punto nítido
            // aun a través del vidrio
            ctx.globalAlpha = dark ? comet.alpha : Math.sqrt(comet.alpha);
            ctx.beginPath();
            ctx.arc(comet.x, comet.y, dark ? 5 : 6, 0, 2 * Math.PI);
            ctx.fillStyle = dark ? '#fff' : '#0636a8';
            ctx.shadowColor = dark ? '#fff' : 'rgba(0, 112, 240, 0.9)';
            ctx.shadowBlur = dark ? 16 : 10;
            ctx.fill();
            ctx.restore();
        }
    }

    // Estrellas fugaces: trazos finos y rápidos, más sutiles que los cometas
    function createShootingStar() {
        const angle = randomBetween(Math.PI * 0.72, Math.PI * 0.85);
        const speed = randomBetween(14, 20);
        return {
            x: randomBetween(width * 0.2, width),
            y: randomBetween(0, height * 0.5),
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            length: randomBetween(90, 170),
            life: 0,
            maxLife: Math.round(randomBetween(28, 42))
        };
    }

    function updateShootingStars() {
        for (const s of shootingStars) {
            s.x += s.vx;
            s.y += s.vy;
            s.life++;
        }
        shootingStars = shootingStars.filter(s => s.life < s.maxLife);
    }

    // En claro la estrella fugaz se atenúa al cruzar bloques de texto, para no distraer de la lectura
    const TEXT_BLOCKS = '.hero-text, .about-text, .skills, .timeline-card, .project-content, .contact-text, .contact-methods';

    function drawShootingStars() {
        const dark = isDarkMode();
        const color = dark ? '255, 255, 255' : '0, 80, 220';
        const textRects = !dark && shootingStars.length
            ? Array.from(document.querySelectorAll(TEXT_BLOCKS), el => el.getBoundingClientRect())
            : [];
        for (const s of shootingStars) {
            const progress = s.life / s.maxLife;
            let alpha = Math.sin(progress * Math.PI) * 0.9;
            const speed = Math.hypot(s.vx, s.vy);
            const tailX = s.x - (s.vx / speed) * s.length;
            const tailY = s.y - (s.vy / speed) * s.length;
            if (!dark) {
                const pts = [[s.x, s.y], [tailX, tailY], [(s.x + tailX) / 2, (s.y + tailY) / 2]];
                const overText = textRects.some(r => pts.some(([x, y]) =>
                    x > r.left - 12 && x < r.right + 12 && y > r.top - 12 && y < r.bottom + 12));
                s.dim = (s.dim === undefined ? 1 : s.dim) + ((overText ? 0.12 : 1) - (s.dim === undefined ? 1 : s.dim)) * 0.25;
                alpha *= s.dim;
            }
            const gradient = ctx.createLinearGradient(s.x, s.y, tailX, tailY);
            gradient.addColorStop(0, `rgba(${color}, ${alpha})`);
            gradient.addColorStop(1, `rgba(${color}, 0)`);
            ctx.beginPath();
            ctx.moveTo(s.x, s.y);
            ctx.lineTo(tailX, tailY);
            ctx.strokeStyle = gradient;
            ctx.lineWidth = dark ? 1.5 : 2.6;
            ctx.lineCap = 'round';
            ctx.stroke();
            if (!dark) {
                // Cabeza visible: sobre fondo claro una línea fina sola se pierde
                ctx.beginPath();
                ctx.arc(s.x, s.y, 2.6, 0, 2 * Math.PI);
                ctx.fillStyle = `rgba(${color}, ${alpha})`;
                if (!lowPower) {
                    ctx.shadowColor = 'rgba(0, 112, 240, 0.7)';
                    ctx.shadowBlur = 8;
                }
                ctx.fill();
                ctx.shadowBlur = 0;
            }
        }
    }

    // En modo liviano se dibuja 1 de cada 2 cuadros y la lógica avanza 2 pasos,
    // así la velocidad de cometas y estrellas fugaces no cambia
    const stepsPerFrame = lowPower ? 2 : 1;
    let skipFrame = false;

    function anim() {
        rafId = requestAnimationFrame(anim);
        if (lowPower) {
            skipFrame = !skipFrame;
            if (skipFrame) return;
        }
        for (let i = 0; i < stepsPerFrame; i++) {
            frame++;
            updateShootingStars();
            updateComets();
        }
        ctx.clearRect(0, 0, width, height);
        drawStars();
        drawShootingStars();
        drawComets();
    }

    function scheduleComets(delay) {
        cometTimer = setTimeout(() => {
            if (isPageVisible) {
                const n = Math.floor(randomBetween(1, 3));
                for (let i = 0; i < n; i++) {
                    setTimeout(() => comets.push(createComet()), i * 400);
                }
            }
            scheduleComets(randomBetween(3000, 7000));
        }, delay);
    }

    function scheduleShootingStars(delay) {
        shootingTimer = setTimeout(() => {
            if (isPageVisible) shootingStars.push(createShootingStar());
            scheduleShootingStars(randomBetween(2000, 5000));
        }, delay);
    }

    function startEffects() {
        clearTimeout(cometTimer);
        clearTimeout(shootingTimer);
        scheduleComets(1200);
        scheduleShootingStars(2500);
    }

    // Cielo quieto: se usa con prefers-reduced-motion y como primer cuadro antes de animar
    function drawStatic() {
        ctx.clearRect(0, 0, width, height);
        drawStars();
    }

    // El ciclo de requestAnimationFrame solo corre con la pestaña visible y sin prefers-reduced-motion.
    // El canvas es fijo y ocupa la ventana, así que nunca queda fuera de pantalla.
    function start() {
        if (running || reducedMotion || document.hidden) return;
        running = true;
        isPageVisible = true;
        comets = [];
        shootingStars = [];
        rafId = requestAnimationFrame(anim);
        startEffects();
    }

    function stop() {
        running = false;
        cancelAnimationFrame(rafId);
        clearTimeout(cometTimer);
        clearTimeout(shootingTimer);
        comets = [];
        shootingStars = [];
    }

    function handleVisibilityChange() {
        isPageVisible = !document.hidden;
        if (isPageVisible) start();
        else stop();
    }

    window.addEventListener('resize', () => {
        r_canvas();
        if (!running) drawStatic();
    });
    r_canvas();
    drawStatic();

    // Sin animación el cielo se redibuja al cambiar de tema. Se observa data-theme en vez del clic: el botón
    // reemplaza el icono al cambiar de tema y deja a e.target desconectado del botón
    new MutationObserver(() => { if (!running) drawStatic(); })
        .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    motionQuery.addEventListener('change', e => {
        reducedMotion = e.matches;
        if (reducedMotion) {
            stop();
            drawStatic();
        } else {
            start();
        }
    });

    document.addEventListener('visibilitychange', handleVisibilityChange);
    // La animación parte cuando el navegador queda libre, para no competir con la carga del texto principal
    const whenIdle = window.requestIdleCallback || (cb => setTimeout(cb, 300));
    whenIdle(start, { timeout: 1500 });
})();


function initTheme() {
    const themeToggleBtn = document.getElementById('theme-toggle-btn');
    const themeIcon = document.getElementById('theme-icon');
    // El script inline del <head> ya puso data-theme antes del primer pintado
    let currentTheme = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';

    function setTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        // La barra del navegador sigue al tema elegido, no solo al del sistema (colores de --bg)
        document.querySelectorAll('meta[name="theme-color"]').forEach(meta => {
            meta.content = theme === 'light' ? '#f7f9fe' : '#040404';
        });
        if (theme === 'light') {
            themeIcon.innerHTML = `
                <!-- Sol -->
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="12" cy="12" r="5" fill="#555e6b"/>
                    <g stroke="#222831" stroke-width="2">
                        <line x1="12" y1="1" x2="12" y2="4"/>
                        <line x1="12" y1="20" x2="12" y2="23"/>
                        <line x1="4.22" y1="4.22" x2="6.34" y2="6.34"/>
                        <line x1="17.66" y1="17.66" x2="19.78" y2="19.78"/>
                        <line x1="1" y1="12" x2="4" y2="12"/>
                        <line x1="20" y1="12" x2="23" y2="12"/>
                        <line x1="4.22" y1="19.78" x2="6.34" y2="17.66"/>
                        <line x1="17.66" y1="6.34" x2="19.78" y2="4.22"/>
                    </g>
                </svg>
            `;
        } else {
            themeIcon.innerHTML = `
                <!-- Luna -->
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M21 12.79A9 9 0 1111.21 3a7 7 0 109.79 9.79z" fill="#b0b0b0"/>
                </svg>
            `;
        }
        currentTheme = theme;
    }

    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', function () {
            setTheme(currentTheme === 'dark' ? 'light' : 'dark');
            // Solo se guarda una elección explícita; sin ella se sigue la preferencia del sistema
            try { localStorage.setItem('theme', currentTheme); } catch (e) {}
        });
        setTheme(currentTheme);
    }
}

function initMobileMenu() {
    const toggle = document.getElementById('nav-toggle');
    const menu = document.getElementById('nav-menu');
    if (!toggle || !menu) return;

    function setOpen(open) {
        menu.classList.toggle('open', open);
        toggle.setAttribute('aria-expanded', String(open));
    }

    toggle.addEventListener('click', () => setOpen(!menu.classList.contains('open')));

    // Cerrar al elegir una sección, con Escape, al tocar fuera o al volver a escritorio
    menu.addEventListener('click', e => {
        if (e.target.closest('.nav-link')) setOpen(false);
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && menu.classList.contains('open')) {
            setOpen(false);
            toggle.focus();
        }
    });
    document.addEventListener('click', e => {
        if (menu.classList.contains('open') && !e.target.closest('.nav')) setOpen(false);
    });
    window.matchMedia('(min-width: 769px)').addEventListener('change', e => {
        if (e.matches) setOpen(false);
    });
}

// Celular: textos largos plegables ("Ver más") y grupo "More projects" acortado.
// Las clases solo tienen efecto dentro de @media (max-width: 768px); en escritorio todo se ve completo.
// Sin JS no se agrega ninguna clase, así que todo queda visible.
const MORE_PROJECTS_VISIBLE_ON_MOBILE = 3;
const mobileQuery = window.matchMedia('(max-width: 768px)');

// Textos de los botones plegables: el build los deja en data-* del <body>, en el idioma de la página
function uiText(name) {
    return document.body.dataset[name] || '';
}

function addToggle(target, collapsedClass, button) {
    if (!target.id) target.id = 'collapsible-' + document.querySelectorAll('[id^="collapsible-"]').length;
    target.classList.add(collapsedClass);
    button.type = 'button';
    button.setAttribute('aria-controls', target.id);
    button.setAttribute('aria-expanded', 'false');
    button.dataset.collapsedClass = collapsedClass;
    target.after(button);
    button.addEventListener('click', () => {
        const expand = target.classList.contains(collapsedClass);
        target.classList.toggle(collapsedClass, !expand);
        button.setAttribute('aria-expanded', String(expand));
        refreshToggles();
        // Al acortar el grupo, volver a su subtítulo: si no, la vista queda muy abajo (salto inmediato, sin animación)
        if (!expand && button.classList.contains('toggle-projects')) {
            const subtitle = document.querySelector('.projects-subtitle') || target;
            const top = subtitle.getBoundingClientRect().top + window.scrollY - 80;
            window.scrollTo({ top, behavior: 'instant' });
        }
    });
}

function textToggle() {
    const button = document.createElement('button');
    button.className = 'toggle-more';
    button.innerHTML = '<span></span> <i class="fas fa-chevron-down" aria-hidden="true"></i>';
    return button;
}

function initMobileCollapse() {
    document.querySelectorAll('.about-text p, .project-description').forEach(el => {
        el.style.setProperty('--clamp-lines', el.matches('.about-text p') ? 7 : 3);
        addToggle(el, 'is-clamped', textToggle());
    });
    document.querySelectorAll('.timeline-points').forEach(list => {
        if (list.children.length > 1) addToggle(list, 'is-collapsed', textToggle());
    });
    // Solo el grupo secundario se acorta; los destacados siempre quedan visibles
    const moreGrid = document.querySelector('.projects-grid--compact');
    if (moreGrid && moreGrid.children.length > MORE_PROJECTS_VISIBLE_ON_MOBILE) {
        const button = document.createElement('button');
        button.className = 'btn btn-secondary toggle-projects';
        button.innerHTML = '<span></span> <i class="fas fa-chevron-down" aria-hidden="true"></i>';
        addToggle(moreGrid, 'is-collapsed', button);
    }

    let resizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(refreshToggles, 150);
    });
    mobileQuery.addEventListener('change', refreshToggles);
    refreshToggles();
}

// Actualiza los textos de los botones y oculta "Ver más" cuando el texto ya cabe completo
function refreshToggles() {
    document.querySelectorAll('[aria-controls][data-collapsed-class]').forEach(button => {
        const target = document.getElementById(button.getAttribute('aria-controls'));
        const expanded = button.getAttribute('aria-expanded') === 'true';
        const label = button.querySelector('span');
        if (button.classList.contains('toggle-projects')) {
            label.textContent = uiText(expanded ? 'projectsShowLess' : 'projectsShowMore');
            return;
        }
        label.textContent = uiText(expanded ? 'showLess' : 'showMore');
        if (target.classList.contains('is-clamped')) {
            button.hidden = !expanded && target.scrollHeight <= target.clientHeight + 1;
        }
    });
}

// El contador "Proyectos en este portafolio" se calcula desde las tarjetas
function initProjectCount() {
    const counter = document.querySelector('[data-count="projects"]');
    if (counter) counter.textContent = document.querySelectorAll('#projects .project-card').length;
}

// El idioma lo define la URL (/ español, /en/ inglés). Al cambiar se conserva la sección que se está viendo:
// la del hash si se llegó por un enlace, o la que ocupa la parte alta de la pantalla si se llegó con scroll.
function currentSectionId() {
    const sections = Array.from(document.querySelectorAll('section[id]'));
    if (!sections.length) return null;
    // Al final de la página la última sección (Contacto) nunca llega arriba: se toma esa
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    if (atBottom) return sections[sections.length - 1].id;
    const line = window.innerHeight * 0.3;
    let current = null;
    for (const section of sections) {
        if (section.getBoundingClientRect().top <= line) current = section.id;
    }
    return current;
}

function initLangSwitch() {
    const link = document.getElementById('lang-switch');
    if (!link) return;
    const base = link.getAttribute('href');
    link.addEventListener('click', () => {
        const id = currentSectionId();
        link.href = id && id !== 'home' ? base + '#' + id : base;
    });
}

// "Copiar correo": copia con navigator.clipboard y lo anuncia en una región aria-live.
// Sin JS (o sin portapapeles) el botón sigue oculto y queda el enlace mailto.
function initCopyEmail() {
    const button = document.querySelector('.copy-email-btn');
    const status = document.querySelector('.copy-status');
    if (!button || !status || !navigator.clipboard || !window.isSecureContext) return;
    button.hidden = false;
    let timer;
    button.addEventListener('click', async () => {
        let message;
        try {
            await navigator.clipboard.writeText(button.dataset.email);
            message = button.dataset.copied;
        } catch (e) {
            message = button.dataset.failed;
        }
        clearTimeout(timer);
        status.textContent = message;
        timer = setTimeout(() => { status.textContent = ''; }, 2500);
    });
}

document.addEventListener('DOMContentLoaded', function () {
    initMobileCollapse();
    initTheme();
    initMobileMenu();
    initProjectCount();
    initLangSwitch();
    initCopyEmail();
});
