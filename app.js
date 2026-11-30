/**
 * INDUSTRIAL PROCESS REPORT — app.js
 * Planilla Ejecutiva de Control de Procesos (Vanilla JS):
 * - Selector dinámico de formato: 45×45 (3 moldes), 33×45 (4 moldes), 33×33 (4 moldes)
 * - Gráfica SVG de Curva de Secadero en tiempo real para los 10 quemadores (Q1–Q10)
 * - Navegación rápida por teclado con Enter / Shift+Enter
 */

document.addEventListener('DOMContentLoaded', () => {
  const FORMAT_CONFIG = {
    '45x45': { molds: 3, shape: 'square' },
    '33x45': { molds: 4, shape: 'rect' },
    '33x33': { molds: 4, shape: 'square' },
  };

  const btnPrint = document.getElementById('btn-print');
  const metaFecha = document.getElementById('meta-fecha');
  const metaFormato = document.getElementById('meta-formato');
  const reportSheet = document.getElementById('report-sheet');
  const p1Grid = document.getElementById('p1-moldes-grid');
  const p2Grid = document.getElementById('p2-moldes-grid');
  const formatPills = Array.from(document.querySelectorAll('.format-pill[data-format]'));
  const dryerSvg = document.getElementById('dryer-curve-svg');

  // --------------------------------------------------------------------------
  // UTILIDADES
  // --------------------------------------------------------------------------
  function initDefaultDate() {
    if (metaFecha && !metaFecha.value) {
      const today = new Date();
      const yyyy = today.getFullYear();
      const mm = String(today.getMonth() + 1).padStart(2, '0');
      const dd = String(today.getDate()).padStart(2, '0');
      metaFecha.value = `${yyyy}-${mm}-${dd}`;
    }
  }

  function parseNum(id) {
    const el = document.getElementById(id);
    if (!el || String(el.value).trim() === '') return null;
    const v = parseFloat(String(el.value).replace(',', '.'));
    return Number.isFinite(v) ? v : null;
  }

  function fmt(val, dec = 0) {
    return val.toLocaleString('es-AR', {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    });
  }

  // Genera un path SVG suavizado (Catmull-Rom a Cubic Bezier)
  function buildSmoothPath(points) {
    if (!points.length) return '';
    if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    if (points.length === 2) {
      return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${points[1].x.toFixed(1)} ${points[1].y.toFixed(1)}`;
    }
    let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i - 1] || points[i];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2] || p2;

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;

      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    return d;
  }

  // --------------------------------------------------------------------------
  // SELECTOR DE FORMATO (3 MOLDES vs 4 MOLDES)
  // --------------------------------------------------------------------------
  function applyFormat(formatId) {
    const id = FORMAT_CONFIG[formatId] ? formatId : '45x45';
    const cfg = FORMAT_CONFIG[id];
    const isFour = cfg.molds === 4;

    if (metaFormato && metaFormato.value !== id) {
      metaFormato.value = id;
    }

    formatPills.forEach((pill) => {
      const active = pill.getAttribute('data-format') === id;
      pill.classList.toggle('is-active', active);
      pill.setAttribute('aria-checked', String(active));
    });

    if (reportSheet) {
      reportSheet.classList.toggle('is-4-molds', isFour);
      reportSheet.setAttribute('data-shape', cfg.shape);
    }

    for (const grid of [p1Grid, p2Grid]) {
      if (!grid) continue;
      grid.classList.toggle('molds-4', isFour);
      grid.classList.toggle('molds-3', !isFour);
    }
  }

  if (metaFormato) {
    metaFormato.addEventListener('change', () => applyFormat(metaFormato.value));
  }

  formatPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      const fmtId = pill.getAttribute('data-format');
      if (fmtId) applyFormat(fmtId);
    });
  });

  // --------------------------------------------------------------------------
  // GRÁFICA EJECUTIVA DE CURVA DE SECADERO (SVG 8 QUEMADORES)
  // --------------------------------------------------------------------------
  function renderDryerCurve() {
    if (!dryerSvg) return;

    const BURNER_COUNT = 8;
    const values = [];
    for (let i = 1; i <= BURNER_COUNT; i++) {
      values.push(parseNum(`sec-q${i}`));
    }
    const valid = values.filter((v) => v !== null);

    const W = 680;
    const H = 132;
    const padL = 38;
    const padR = 16;
    const padT = 18;
    const padB = 22;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    const colW = innerW / BURNER_COUNT;
    const xAt = (i) => padL + colW * (i + 0.5);

    const minData = valid.length ? Math.min(...valid) : 90;
    const maxData = valid.length ? Math.max(...valid) : 170;
    const yMin = valid.length ? Math.floor((minData - 15) / 10) * 10 : 80;
    const yMax = valid.length ? Math.ceil((maxData + 15) / 10) * 10 : 180;
    const ySpan = Math.max(25, yMax - yMin);
    const yAt = (val) => padT + innerH - ((val - yMin) / ySpan) * innerH;

    let svg = `
      <defs>
        <linearGradient id="dryerAreaFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f97316" stop-opacity="0.30" />
          <stop offset="70%" stop-color="#f97316" stop-opacity="0.07" />
          <stop offset="100%" stop-color="#f97316" stop-opacity="0.0" />
        </linearGradient>
      </defs>
    `;

    // Grilla horizontal de temperaturas (4 niveles)
    for (let s = 0; s <= 3; s++) {
      const val = yMin + (ySpan / 3) * s;
      const y = yAt(val);
      svg += `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-width="1" ${s === 0 ? '' : 'stroke-dasharray="3 3"'} />
        <text x="${padL - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end" font-size="8.5" font-weight="600" font-family="IBM Plex Mono, monospace" fill="#64748b">${Math.round(val)}°</text>
      `;
    }

    // Guías verticales por cada quemador Q1..Q8
    for (let i = 0; i < BURNER_COUNT; i++) {
      const x = xAt(i);
      svg += `
        <line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${H - padB}" stroke="#f1f5f9" stroke-width="1" />
        <text x="${x.toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="8.5" font-weight="700" font-family="IBM Plex Mono, monospace" fill="#475569">Q${i + 1}</text>
      `;
    }

    // Puntos reales cargados
    const realPts = [];
    for (let i = 0; i < BURNER_COUNT; i++) {
      if (values[i] !== null) {
        realPts.push({ i, val: values[i], x: xAt(i), y: yAt(values[i]) });
      }
    }

    if (realPts.length >= 2) {
      const smoothReal = buildSmoothPath(realPts);
      const areaD = `${smoothReal} L ${realPts[realPts.length - 1].x.toFixed(1)} ${(H - padB).toFixed(1)} L ${realPts[0].x.toFixed(1)} ${(H - padB).toFixed(1)} Z`;
      svg += `<path d="${areaD}" fill="url(#dryerAreaFill)" />`;
      svg += `<path d="${smoothReal}" fill="none" stroke="#ea580c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />`;
    }

    // Nodos y etiquetas de valor en cada punto cargado
    for (const p of realPts) {
      const labelY = Math.max(padT + 9, p.y - 8);
      const pillW = 28;
      const pillH = 13;
      svg += `
        <line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${p.x.toFixed(1)}" y2="${(H - padB).toFixed(1)}" stroke="#f97316" stroke-width="1" stroke-dasharray="2 2" opacity="0.5" />
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.4" fill="#ffffff" stroke="#ea580c" stroke-width="2.2" />
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2" fill="#ea580c" />
        <rect x="${(p.x - pillW / 2).toFixed(1)}" y="${(labelY - 9.5).toFixed(1)}" width="${pillW}" height="${pillH}" rx="3" fill="#c2410c" />
        <text x="${p.x.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle" font-size="8.2" font-weight="700" font-family="IBM Plex Mono, monospace" fill="#ffffff">${fmt(p.val, 0)}°</text>
      `;
    }

    dryerSvg.innerHTML = svg;
  }

  // --------------------------------------------------------------------------
  // IMPRIMIR Y EVENTOS
  // --------------------------------------------------------------------------
  if (btnPrint) {
    btnPrint.addEventListener('click', () => {
      window.print();
    });
  }

  if (reportSheet) {
    reportSheet.addEventListener('input', (e) => {
      const target = e.target;
      if (target && target.matches('input, select, textarea')) {
        target.classList.toggle('has-value', String(target.value ?? '').trim() !== '');
      }
      renderDryerCurve();
    });
  }

  // Navegación ágil con Enter / Shift+Enter
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target && e.target.matches('input[type="number"], input[type="text"], input[type="date"], select')) {
      e.preventDefault();
      const visibleInputs = Array.from(
        document.querySelectorAll('.report-sheet input:not([type="hidden"]), .report-sheet select, .report-sheet textarea')
      ).filter((el) => el.offsetParent !== null);

      const idx = visibleInputs.indexOf(e.target);
      const nextIdx = e.shiftKey ? idx - 1 : idx + 1;
      if (nextIdx >= 0 && nextIdx < visibleInputs.length) {
        visibleInputs[nextIdx].focus();
        if (visibleInputs[nextIdx].select) visibleInputs[nextIdx].select();
      }
    }
  });

  // Inicializar
  initDefaultDate();
  applyFormat(metaFormato ? metaFormato.value : '45x45');
  renderDryerCurve();
});
