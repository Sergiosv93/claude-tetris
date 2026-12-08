'use strict';

// Récords locales. Se carga antes de game.js: sus globales (board, score, overlay...)
// solo se usan dentro de funciones.

const RECORDS_KEY = 'tetris-records';
const RECORDS_MAX = 5;
const NAME_MAX = 12;
const RESET_CONFIRM_MS = 3000; // tiempo para confirmar el borrado

const startScreen = document.getElementById('start-screen');
const playBtn = document.getElementById('play-btn');
const gameRecords = document.getElementById('game-records');
const newRecordEl = document.getElementById('new-record');
const nameForm = document.getElementById('name-form');
const nameInput = document.getElementById('name-input');

let records = loadRecords();
let combo = 0;            // piezas seguidas que limpian líneas
let runBestCombo = 0;     // mejor combo de la partida en curso
let pendingEntry = null;  // puntuación que entra en el top, aún sin guardar
let savedEntry = null;    // entrada ya guardada de la última partida (para resaltarla)
let nameKeyFresh = false; // false hasta que se pulsa una tecla nueva en el campo de nombre
let resetTimer = null;    // activo mientras se espera la confirmación de borrado

function cleanName(name) {
  return name.trim().slice(0, NAME_MAX).trim() || 'Jugador';
}

function validCount(n) {
  return Number.isSafeInteger(n) && n >= 0;
}

// Devuelve siempre una estructura válida, aunque el JSON esté corrupto
function parseRecords(json) {
  let data = null;
  try { data = JSON.parse(json); } catch (e) { /* JSON corrupto */ }
  const top = data && Array.isArray(data.top) ? data.top : [];
  return {
    top: top
      .filter(e => e && typeof e.name === 'string' && validCount(e.score) && e.score > 0 && validCount(e.lines))
      .map(e => ({ name: cleanName(e.name), score: e.score, lines: e.lines }))
      .sort((a, b) => b.score - a.score)
      .slice(0, RECORDS_MAX),
    bestCombo: data && validCount(data.bestCombo) ? data.bestCombo : 0,
    maxLines: data && validCount(data.maxLines) ? data.maxLines : 0,
  };
}

function loadRecords() {
  let json = null;
  try { json = localStorage.getItem(RECORDS_KEY); } catch (e) { /* sin almacenamiento */ }
  return parseRecords(json);
}

function saveRecords() {
  try { localStorage.setItem(RECORDS_KEY, JSON.stringify(records)); } catch (e) { /* solo en memoria */ }
}

function qualifies(points) {
  return points > 0 && (records.top.length < RECORDS_MAX || points > records.top[RECORDS_MAX - 1].score);
}

// Top con la entrada añadida; en caso de empate va detrás de las existentes
function topWith(entry) {
  return [...records.top, entry].sort((a, b) => b.score - a.score).slice(0, RECORDS_MAX);
}

function updateStats(runCombo, runLines) {
  records.bestCombo = Math.max(records.bestCombo, runCombo);
  records.maxLines = Math.max(records.maxLines, runLines);
}

function trackCombo(cleared) {
  combo = cleared > 0 ? combo + 1 : 0;
  runBestCombo = Math.max(runBestCombo, combo);
}

function savePending() {
  if (!pendingEntry) return;
  const entry = pendingEntry;
  pendingEntry = null;
  savedEntry = { name: cleanName(nameInput.value), score: entry.score, lines: entry.lines };
  records.top = topWith(savedEntry);
  updateStats(entry.combo, entry.lines); // por si se borraron los récords antes de guardar
  saveRecords();
}

function disarmReset() {
  clearTimeout(resetTimer);
  resetTimer = null;
}

function renderRow(entry, position) {
  const row = document.createElement('tr');
  row.classList.toggle('current', entry === pendingEntry || entry === savedEntry);
  const name = entry === pendingEntry ? cleanName(nameInput.value) : entry.name;
  for (const text of [position, name, entry.score.toLocaleString(), entry.lines]) {
    const cell = document.createElement('td');
    cell.textContent = text;
    row.append(cell);
  }
  return row;
}

// Pinta las dos tablas: pantalla de inicio y game over
function renderRecords() {
  const top = pendingEntry ? topWith(pendingEntry) : records.top;
  for (const box of document.querySelectorAll('.records')) {
    box.querySelector('table').hidden = top.length === 0;
    box.querySelector('.records-empty').hidden = top.length > 0;
    box.querySelector('tbody').replaceChildren(...top.map((entry, i) => renderRow(entry, i + 1)));
    box.querySelector('.best-combo').textContent = records.bestCombo;
    box.querySelector('.max-lines').textContent = records.maxLines;
    const resetBtn = box.querySelector('.records-reset');
    resetBtn.textContent = resetTimer ? '¿Seguro?' : 'Borrar récords';
    resetBtn.classList.toggle('armed', resetTimer !== null);
  }
}

// Prepara una partida nueva. score ya es 0 aquí: pendingEntry lleva sus propios datos
function resetRun() {
  savePending();
  savedEntry = null;
  combo = 0;
  runBestCombo = 0;
  disarmReset();
  playBtn.blur(); // sin foco, Espacio no puede pulsar un botón al acabar la partida
  restartBtn.blur();
  startScreen.classList.add('hidden');
  gameRecords.hidden = true; // #overlay también se usa para la pausa
}

function showStart() {
  board = createBoard();
  gameOver = true; // bloquea el teclado hasta pulsar Jugar
  draw();
  renderRecords();
  startScreen.classList.remove('hidden');
  playBtn.focus({ preventScroll: true });
}

function showGameOverRecords() {
  updateStats(runBestCombo, lines);
  saveRecords();
  pendingEntry = qualifies(score) ? { score, lines, combo: runBestCombo } : null;
  nameInput.value = '';
  nameKeyFresh = false;
  newRecordEl.hidden = nameForm.hidden = !pendingEntry;
  gameRecords.hidden = false;
  renderRecords();
  if (pendingEntry) nameInput.focus({ preventScroll: true });
}

playBtn.addEventListener('click', () => init());

function confirmName() {
  savePending();
  nameForm.hidden = true;
  renderRecords();
}

nameForm.addEventListener('submit', e => {
  e.preventDefault();
  confirmName();
});

// Cerrar o recargar la página tampoco pierde la puntuación pendiente
window.addEventListener('pagehide', confirmName);

nameInput.addEventListener('input', renderRecords);

nameInput.addEventListener('keydown', e => {
  e.stopPropagation(); // escribir no debe activar los controles del juego
  if (!e.repeat) nameKeyFresh = true;
  // ignora la tecla que seguía pulsada al terminar la partida y los espacios iniciales
  if (!nameKeyFresh || (e.code === 'Space' && !nameInput.value)) e.preventDefault();
});

for (const btn of document.querySelectorAll('.records-reset')) {
  btn.addEventListener('click', e => {
    if (e.detail > 1) return; // un doble clic no cuenta como confirmación
    if (resetTimer) {
      disarmReset();
      records = parseRecords(null);
      saveRecords();
    } else {
      resetTimer = setTimeout(() => { disarmReset(); renderRecords(); }, RESET_CONFIRM_MS);
    }
    renderRecords();
  });
  // mantener Enter pulsado no cuenta como segundo clic
  btn.addEventListener('keydown', e => { if (e.repeat) e.preventDefault(); });
}

// Otra pestaña cambió los récords: evita sobrescribirlos con datos antiguos
window.addEventListener('storage', e => {
  if (e.key !== RECORDS_KEY && e.key !== null) return;
  records = parseRecords(e.newValue);
  if (savedEntry) {
    const { name, score: points, lines: runLines } = savedEntry;
    savedEntry = records.top.find(r => r.name === name && r.score === points && r.lines === runLines) || null;
  }
  if (pendingEntry && !qualifies(pendingEntry.score)) {
    pendingEntry = null;
    newRecordEl.hidden = nameForm.hidden = true;
  }
  renderRecords();
});
