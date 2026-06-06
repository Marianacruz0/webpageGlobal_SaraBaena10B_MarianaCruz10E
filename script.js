let chart = null;
let currentDist = 'uniform';
let isDragging = false;
let startX = null;
let selection = { min: null, max: null };

const dists = {
  uniform: {
    params: { a: 0, b: 10 },
    pdf: (x, p) => (x >= p.a && x <= p.b)? 1 / (p.b - p.a) : 0,
    range: p => [p.a - 2, p.b + 2],
    html: `<label>a (min): <input type="number" id="a" value="0" step="0.1"></label>
           <label>b (max): <input type="number" id="b" value="10" step="0.1"></label>`
  },
  triangular: {
    params: { a: 0, b: 10, c: 5 },
    pdf: (x, p) => {
      if (x < p.a || x > p.b) return 0;
      return x <= p.c? 2*(x-p.a)/((p.b-p.a)*(p.c-p.a)) : 2*(p.b-x)/((p.b-p.a)*(p.b-p.c));
    },
    range: p => [p.a - 1, p.b + 1],
    html: `<label>a: <input type="number" id="a" value="0" step="0.1"></label>
           <label>b: <input type="number" id="b" value="10" step="0.1"></label>
           <label>c (mode): <input type="number" id="c" value="5" step="0.1"></label>`
  },
  linear: {
    params: { a: 0, b: 10, type: 'inc' },
    pdf: (x, p) => {
      if (x < p.a || x > p.b) return 0;
      return p.type === 'inc'? 2*(x-p.a)/Math.pow(p.b-p.a,2) : 2*(p.b-x)/Math.pow(p.b-p.a,2);
    },
    range: p => [p.a - 1, p.b + 1],
    html: `<label>a: <input type="number" id="a" value="0" step="0.1"></label>
           <label>b: <input type="number" id="b" value="10" step="0.1"></label>
           <label>Tipo: <select id="type"><option value="inc">Increasing</option><option value="dec">Decreasing</option></select></label>`
  },
  piecewise: {
    params: { x1: 0, x2: 5, x3: 10, h1: 0.1, h2: 0.2 },
    pdf: (x, p) => {
      if (x < p.x1 || x > p.x3) return 0;
      return x <= p.x2? p.h1 : p.h2;
    },
    range: p => [p.x1 - 1, p.x3 + 1],
    html: `<label>x1: <input type="number" id="x1" value="0"></label>
           <label>x2: <input type="number" id="x2" value="5"></label>
           <label>x3: <input type="number" id="x3" value="10"></label>
           <label>h1: <input type="number" id="h1" value="0.1" step="0.01"></label>
           <label>h2: <input type="number" id="h2" value="0.2" step="0.01"></label>`
  },
  normal: {
    params: { mu: 0, sigma: 1 },
    pdf: (x, p) => (1/(p.sigma*Math.sqrt(2*Math.PI))) * Math.exp(-0.5*Math.pow((x-p.mu)/p.sigma,2)),
    range: p => [p.mu - 4*p.sigma, p.mu + 4*p.sigma],
    html: `<label>μ (mean): <input type="number" id="mu" value="0" step="0.1"></label>
           <label>σ (std dev): <input type="number" id="sigma" value="1" step="0.1" min="0.1"></label>`
  }
};

function getP() {
  const d = dists[currentDist];
  const p = {};
  for (let k in d.params) {
    const el = document.getElementById(k);
    p[k] = el? (k === 'type'? el.value : parseFloat(el.value)) : d.params[k];
  }
  return p;
}

function integrate(a, b) {
  const d = dists[currentDist];
  const p = getP();
  const steps = 3000;
  const dx = (b - a) / steps;
  let area = 0;
  for (let i = 0; i < steps; i++) {
    area += d.pdf(a + i * dx + dx/2, p) * dx;
  }
  return area;
}

function updateProbDisplay() {
  if (selection.min === null || selection.max === null) {
    document.getElementById('interval').textContent = '[Ninguno]';
    document.getElementById('prob').textContent = '0.0000';
    return;
  }
  const prob = integrate(selection.min, selection.max);
  document.getElementById('interval').textContent = `[${selection.min.toFixed(2)}, ${selection.max.toFixed(2)}]`;
  document.getElementById('prob').textContent = prob.toFixed(4);
}

function drawChart() {
  const ctx = document.getElementById('chart').getContext('2d');
  const d = dists[currentDist];
  const p = getP();
  const [xMin, xMax] = d.range(p);

  const labels = [];
  const data = [];
  const shadedData = [];

  for (let i = 0; i <= 400; i++) {
    const x = xMin + (xMax - xMin) * i / 400;
    labels.push(x);
    const y = d.pdf(x, p);
    data.push(y);

    // SOMBREADO REAL BAJO LA CURVA
    if (selection.min!== null && selection.max!== null && x >= selection.min && x <= selection.max) {
      shadedData.push(y);
    } else {
      shadedData.push(null);
    }
  }

  if (chart) chart.destroy();

  const datasets = [{
    label: 'PDF f(x)',
    data: data,
    borderColor: '#1a73e8',
    backgroundColor: 'rgba(26,115,232,0.1)',
    borderWidth: 3,
    fill: true,
    tension: 0.1,
    pointRadius: 0
  }];

  // Dataset para el área sombreada bajo la curva
  if (selection.min!== null && selection.max!== null) {
    datasets.push({
      label: 'Selected Area',
      data: shadedData,
      borderColor: '#ea4335',
      backgroundColor: 'rgba(234, 67, 53, 0.5)',
      borderWidth: 2,
      fill: true,
      pointRadius: 0
    });
  }

  chart = new Chart(ctx, {
    type: 'line',
    data: { labels: labels, datasets: datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: { display: false },
        title: { display: true, text: `${currentDist.toUpperCase()} Distribution`, font: {size: 16} },
        tooltip: {
          callbacks: {
            label: (ctx) => `x: ${ctx.parsed.x.toFixed(2)}, f(x): ${ctx.parsed.y.toFixed(4)}`
          }
        }
      },
      scales: {
        x: {
          type: 'linear',
          title: { display: true, text: 'x', font: {weight: 'bold'} },
          ticks: { callback: (val) => val.toFixed(1) }
        },
        y: {
          title: { display: true, text: 'f(x)', font: {weight: 'bold'} },
          beginAtZero: true
        }
      }
    }
  });

  document.getElementById('total').textContent = integrate(xMin, xMax).toFixed(4);
  updateProbDisplay();
}

function setupDrag() {
  const canvas = document.getElementById('chart');

  canvas.addEventListener('mousedown', (e) => {
    if (!chart) return;
    const rect = canvas.getBoundingClientRect();
    const x = chart.scales.x.getValueForPixel(e.clientX - rect.left);
    startX = x;
    isDragging = true;
  });

  canvas.addEventListener('mousemove', (e) => {
    if (!isDragging || startX === null ||!chart) return;
    const rect = canvas.getBoundingClientRect();
    const x = chart.scales.x.getValueForPixel(e.clientX - rect.left);
    selection.min = Math.min(startX, x);
    selection.max = Math.max(startX, x);
    drawChart();
  });

  canvas.addEventListener('mouseup', () => {
    isDragging = false;
    startX = null;
  });

  canvas.addEventListener('mouseleave', () => {
    isDragging = false;
    startX = null;
  });

  // Zoom con rueda
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (!chart) return;
    const delta = e.deltaY > 0? 1.1 : 0.9;
    const xScale = chart.scales.x;
    const range = xScale.max - xScale.min;
    const center = (xScale.min + xScale.max) / 2;
    const newRange = range * delta;
    chart.options.scales.x.min = center - newRange / 2;
    chart.options.scales.x.max = center + newRange / 2;
    chart.update('none');
  });

  // Doble click reset
  canvas.addEventListener('dblclick', () => {
    selection = { min: null, max: null };
    drawChart();
  });
}

// Funciones para P(X<a) y P(X>b)
function calcBelow() {
  const a = parseFloat(document.getElementById('belowInput').value);
  if (isNaN(a)) return;
  const d = dists[currentDist];
  const p = getP();
  const [xMin] = d.range(p);
  selection = { min: xMin, max: a };
  drawChart();
}

function calcAbove() {
  const b = parseFloat(document.getElementById('aboveInput').value);
  if (isNaN(b)) return;
  const d = dists[currentDist];
  const p = getP();
  const [, xMax] = d.range(p);
  selection = { min: b, max: xMax };
  drawChart();
}

function init() {
  document.getElementById('distType').addEventListener('change', (e) => {
    currentDist = e.target.value;
    document.getElementById('params').innerHTML = dists[currentDist].html;
    selection = { min: null, max: null };
    drawChart();
  });

  document.getElementById('params').addEventListener('input', () => {
    selection = { min: null, max: null };
    drawChart();
  });

  document.getElementById('params').innerHTML = dists[currentDist].html;
  drawChart();
  setupDrag();
}

window.addEventListener('load', init);
// ========== C9: APPLICATION MODE ==========
let dataChart = null;
let currentData = [];
let fittedParams = null;

// Datos de ejemplo - REEMPLAZA ESTOS CON LOS CSV REALES DEL PROFE
const datasets = {
  ages: {
    name: "Student Ages",
    data: [14,15,15,16,14,15,16,15,14,16,15,15,14,16,15,14,15,16,15,14,15,16,15,14,16,15,14,15,16,15]
  },
  testscores: {
    name: "Test Scores",
    data: [78,85,92,67,88,91,73,82,79,85,90,76,84,88,92,81,75,89,83,86,78,91,84,79,88,85,82,90,77,86]
  },
  heights: {
    name: "Student Heights (cm)",
    data: [165,172,168,175,162,170,169,171,166,174,168,170,165,173,169,167,172,170,168,171,166,174,169,167,172,170,168,173,166,171]
  }
};

document.getElementById('datasetSelect').addEventListener('change', (e) => {
  const key = e.target.value;
  if (!key) {
    document.getElementById('dataDisplay').style.display = 'none';
    return;
  }

  currentData = datasets[key].data;
  document.getElementById('dataTitle').textContent = datasets[key].name;
  document.getElementById('sampleSize').textContent = currentData.length;

  const mean = currentData.reduce((a,b) => a+b, 0) / currentData.length;
  const variance = currentData.reduce((sum, x) => sum + Math.pow(x - mean, 2), 0) / currentData.length;
  const stdDev = Math.sqrt(variance);

  document.getElementById('dataMean').textContent = mean.toFixed(2);
  document.getElementById('dataStdDev').textContent = stdDev.toFixed(2);
  document.getElementById('dataDisplay').style.display = 'block';

  drawDataHistogram();
});

function drawDataHistogram() {
  const ctx = document.getElementById('dataChart').getContext('2d');
  if (dataChart) dataChart.destroy();

  // Crear histograma
  const min = Math.min(...currentData);
  const max = Math.max(...currentData);
  const binCount = 10;
  const binWidth = (max - min) / binCount;
  const bins = Array(binCount).fill(0);
  const binLabels = [];

  for (let i = 0; i < binCount; i++) {
    binLabels.push((min + i * binWidth).toFixed(1));
  }

  currentData.forEach(x => {
    const bin = Math.min(Math.floor((x - min) / binWidth), binCount - 1);
    bins[bin]++;
  });

  // Normalizar a densidad
  const densities = bins.map(b => b / (currentData.length * binWidth));

  dataChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: binLabels,
      datasets: [{
        label: 'Data Frequency',
        data: densities,
        backgroundColor: 'rgba(26, 115, 232, 0.6)',
        borderColor: '#1a73e8',
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { title: { display: true, text: 'Value' } },
        y: { title: { display: true, text: 'Density' }, beginAtZero: true }
      }
    }
  });
}

function fitDistribution() {
  const distType = document.getElementById('fitDist').value;
  const mean = currentData.reduce((a,b) => a+b, 0) / currentData.length;
  const variance = currentData.reduce((sum, x) => sum + Math.pow(x - mean, 2), 0) / currentData.length;
  const stdDev = Math.sqrt(variance);
  const min = Math.min(...currentData);
  const max = Math.max(...currentData);

  let pdf = null;
  let params = {};

  if (distType === 'normal') {
    params = { mu: mean, sigma: stdDev };
    pdf = (x) => (1/(stdDev*Math.sqrt(2*Math.PI))) * Math.exp(-0.5*Math.pow((x-mean)/stdDev,2));
  } else if (distType === 'uniform') {
    params = { a: min, b: max };
    pdf = (x) => (x >= min && x <= max)? 1/(max-min) : 0;
  } else if (distType === 'triangular') {
    const mode = mean; // Aproximación
    params = { a: min, b: max, c: mode };
    pdf = (x) => {
      if (x < min || x > max) return 0;
      return x <= mode? 2*(x-min)/((max-min)*(mode-min)) : 2*(max-x)/((max-min)*(max-mode));
    };
  }

  fittedParams = { type: distType, params: params, pdf: pdf };

  // Overlay la curva teórica
  const xMin = min - (max-min)*0.2;
  const xMax = max + (max-min)*0.2;
  const curveData = [];

  for (let i = 0; i <= 200; i++) {
    const x = xMin + (xMax - xMin) * i / 200;
    curveData.push({ x: x, y: pdf(x) });
  }

  dataChart.data.datasets[1] = {
    label: `Fitted ${distType} PDF`,
    data: curveData,
    type: 'line',
    borderColor: '#ea4335',
    backgroundColor: 'rgba(234, 67, 53, 0.1)',
    borderWidth: 3,
    fill: true,
    tension: 0.1,
    pointRadius: 0
  };

  dataChart.update();
}

function calcDataProb(type) {
  if (!fittedParams) {
    alert('First fit a distribution!');
    return;
  }

  let prob = 0;
  const pdf = fittedParams.pdf;
  const min = Math.min(...currentData) - 10;
  const max = Math.max(...currentData) + 10;

  if (type === 'below') {
    const a = parseFloat(document.getElementById('dataBelow').value);
    if (isNaN(a)) return;
    prob = integrateRange(pdf, min, a);
    document.getElementById('dataProbResult').textContent = `P(X < ${a}) = ${prob.toFixed(4)}`;
  } else if (type === 'above') {
    const b = parseFloat(document.getElementById('dataAbove').value);
    if (isNaN(b)) return;
    prob = integrateRange(pdf, b, max);
    document.getElementById('dataProbResult').textContent = `P(X > ${b}) = ${prob.toFixed(4)}`;
  } else if (type === 'between') {
    const c = parseFloat(document.getElementById('dataFrom').value);
    const d = parseFloat(document.getElementById('dataTo').value);
    if (isNaN(c) || isNaN(d)) return;
    prob = integrateRange(pdf, c, d);
    document.getElementById('dataProbResult').textContent = `P(${c} < X < ${d}) = ${prob.toFixed(4)}`;
  }
}

function integrateRange(pdf, a, b) {
  const steps = 3000;
  const dx = (b - a) / steps;
  let area = 0;
  for (let i = 0; i < steps; i++) {
    area += pdf(a + i * dx + dx/2) * dx;
  }
  return area;
}