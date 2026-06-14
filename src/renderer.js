'use strict';

console.log('[RENDERER] Avviato');
if (!window.electronAPI) {
  console.error('[RENDERER] ❌ electronAPI non disponibile!');
  alert('ERRORE: API Electron non trovata. L\'app non funzionerà.');
} else {
  console.log('[RENDERER] ✅ electronAPI disponibile:', Object.keys(window.electronAPI));
}

// ─── Stato applicazione ───────────────────────────────────────────────────────
const state = {
  scanResults: {},
  totalFound: 0,
  history: JSON.parse(localStorage.getItem('cleanHistory') || '[]'),
  totalCleaned: parseInt(localStorage.getItem('totalCleanedBytes') || '0'),
  totalFiles: parseInt(localStorage.getItem('totalCleanedFiles') || '0'),
  lastCleaned: localStorage.getItem('lastCleaned') || null,
  scanning: false,
  cleaning: false,
};

// ─── Utility ──────────────────────────────────────────────────────────────────
function fmtSize(bytes) {
  if (bytes < 1024)       return `${bytes} B`;
  if (bytes < 1024 ** 2)  return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3)  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' })
    + ' ' + d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
}

function saveState() {
  try {
    localStorage.setItem('cleanHistory',      JSON.stringify(state.history.slice(0, 50)));
    localStorage.setItem('totalCleanedBytes', String(state.totalCleaned));
    localStorage.setItem('totalCleanedFiles', String(state.totalFiles));
    if (state.lastCleaned) localStorage.setItem('lastCleaned', state.lastCleaned);
  } catch (_) {}
}

// ─── Toast ────────────────────────────────────────────────────────────────────
let toastTimeout;
function showToast(msg, type = 'info') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast show ${type}`;
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => el.classList.remove('show'), 3500);
}

// ─── Log ──────────────────────────────────────────────────────────────────────
function addLog(msg, cls = '') {
  const content = document.getElementById('logContent');
  const line = document.createElement('div');
  line.className = `log-line ${cls}`;
  line.textContent = msg;
  content.appendChild(line);
  content.scrollTop = content.scrollHeight;
  while (content.children.length > 500) content.removeChild(content.firstChild);
}

function clearLog() {
  const content = document.getElementById('logContent');
  content.innerHTML = '';
  addLog('Log pulito.', 'muted');
}

// ─── Sidebar navigation ───────────────────────────────────────────────────────
function switchTab(tabName) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const panel = document.getElementById(`tab-${tabName}`);
  const nav   = document.querySelector(`[data-tab="${tabName}"]`);
  if (panel) panel.classList.add('active');
  if (nav)   nav.classList.add('active');
}

document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// ─── Titlebar controls ────────────────────────────────────────────────────────
document.getElementById('btnMin')  ?.addEventListener('click', () => window.electronAPI.minimizeWindow());
document.getElementById('btnMax')  ?.addEventListener('click', () => window.electronAPI.maximizeWindow());
document.getElementById('btnClose')?.addEventListener('click', () => window.electronAPI.closeWindow());

// ─── Disk info ────────────────────────────────────────────────────────────────
async function refreshDiskInfo() {
  const info = await window.electronAPI.getDiskInfo();
  document.getElementById('diskLabel').textContent =
    `${info.used} usati · ${info.free} liberi · ${info.total} totali`;
  document.getElementById('diskBar').style.width = `${info.pct}%`;
  document.getElementById('diskPct').textContent  = `${info.pct}%`;
}

document.getElementById('btnRefreshDisk')?.addEventListener('click', refreshDiskInfo);

// ─── Categorie: toggle selezione ─────────────────────────────────────────────
document.querySelectorAll('.cat-card').forEach(card => {
  card.addEventListener('click', () => {
    if (state.scanning || state.cleaning) return;
    card.classList.toggle('selected');
  });
});

function getSelectedCats() {
  return [...document.querySelectorAll('.cat-card.selected')].map(c => c.dataset.cat);
}

// ─── Scansione ────────────────────────────────────────────────────────────────
async function runScan() {
  const cats = getSelectedCats();
  if (cats.length === 0) { showToast('Seleziona almeno una categoria.', 'error'); return; }
  if (state.scanning || state.cleaning) return;

  state.scanning = true;
  setBusy(true);
  state.scanResults = {};
  state.totalFound  = 0;

  document.getElementById('foundLabel').textContent = '';
  document.getElementById('btnClean').disabled = true;
  document.getElementById('progressWrap').style.display = 'flex';
  setProgress(0, 'Analisi in corso...');

  document.querySelectorAll('.cat-size').forEach(el => { el.textContent = '—'; el.style.color = ''; });
  clearLog();
  addLog(`Avvio scansione (${cats.length} categorie)...`);

  try {
    const results = await window.electronAPI.scan(cats);
    let total = 0;

    for (const [cat, data] of Object.entries(results)) {
      state.scanResults[cat] = data;
      total += data.size;
      const sizeEl = document.getElementById(`catsize-${cat}`);
      if (sizeEl) {
        sizeEl.textContent = data.size > 0 ? data.formattedSize : '0 B';
        sizeEl.style.color = data.size > 0 ? 'var(--accent)' : 'var(--muted2)';
      }
      addLog(`  ${cat}: ${data.formattedSize} (${data.dirs} percorsi trovati)`);
    }

    state.totalFound = total;
    setProgress(100, 'Scansione completata');

    if (total > 0) {
      document.getElementById('foundLabel').textContent = `Trovati: ${fmtSize(total)}`;
      document.getElementById('btnClean').disabled = false;
      document.getElementById('btnCleanLabel').textContent = `Pulisci · ${fmtSize(total)}`;
      addLog(`✓ Totale trovato: ${fmtSize(total)}`, 'success');
      showToast(`Trovati ${fmtSize(total)} da liberare.`, 'info');
    } else {
      addLog('Nessun file trovato (o permessi insufficienti).', 'warn');
      showToast('Nessun file trovato.', 'info');
    }
  } catch (e) {
    addLog(`Errore: ${e.message}`, 'error');
    showToast('Errore durante la scansione.', 'error');
  }

  state.scanning = false;
  setBusy(false);
  setTimeout(() => setProgress(0, ''), 1500);
}

// ─── Pulizia ──────────────────────────────────────────────────────────────────
function runClean() {
  console.log('[RENDERER] runClean chiamata');
  const cats = getSelectedCats();
  if (cats.length === 0) { showToast('Seleziona almeno una categoria.', 'error'); return; }
  if (state.cleaning || state.scanning) return;

  const confirmEnabled = document.getElementById('settingConfirm')?.checked ?? true;

  if (confirmEnabled) {
    showModal(
      'Conferma pulizia',
      `Stai per eliminare definitivamente circa <strong>${fmtSize(state.totalFound)}</strong> di file da ${cats.length} categorie.<br><br>Questa operazione è irreversibile.`,
      () => startCleanProcess(cats)
    );
  } else {
    startCleanProcess(cats);
  }
}

function startCleanProcess(cats) {
  console.log('[RENDERER] startCleanProcess chiamato con cats:', cats);
  state.cleaning = true;
  setBusy(true);
  document.getElementById('btnClean').disabled = true;
  document.getElementById('progressWrap').style.display = 'flex';
  setProgress(0, 'Avvio pulizia...');
  clearLog();
  addLog(`Avvio pulizia (${cats.length} categorie)...`);

  window.electronAPI.removeCleanListeners();

  const detailedLog = document.getElementById('settingDetailedLog')?.checked ?? false;

  window.electronAPI.onCleanLog((msg) => {
    console.log('[RENDERER] onCleanLog:', msg);
    const isDetail = msg.trim().startsWith('✓') || msg.trim().startsWith('—');
    if (!isDetail || detailedLog) {
      const cls = msg.includes('⚠') ? 'warn' : msg.includes('✓') ? 'success' : '';
      addLog(msg, cls);
    }
  });

  window.electronAPI.onCleanProgress(({ pct, label }) => {
    console.log('[RENDERER] onCleanProgress:', pct, label);
    setProgress(pct, label);
  });

  window.electronAPI.onCleanDone(({ totalBytes, formattedSize, totalFiles }) => {
    console.log('[RENDERER] onCleanDone ricevuto:', { totalBytes, formattedSize, totalFiles });
    state.cleaning = false;
    setBusy(false);
    setProgress(100, 'Completato!');

    state.totalCleaned += totalBytes;
    state.totalFiles   += totalFiles;
    state.lastCleaned   = new Date().toISOString();

    const histItem = {
      date: state.lastCleaned,
      size: totalBytes,
      formattedSize,
      files: totalFiles,
      cats,
    };
    if (document.getElementById('settingHistory')?.checked ?? true) {
      state.history.unshift(histItem);
    }
    saveState();

    refreshDiskInfo();
    updateDashboardStats();
    renderHistory();

    document.getElementById('foundLabel').textContent = `✓ Liberati: ${formattedSize}`;
    document.getElementById('btnCleanLabel').textContent = 'Pulisci';
    document.getElementById('btnClean').disabled = true;
    document.querySelectorAll('.cat-size').forEach(el => { el.textContent = '—'; el.style.color = ''; });

    addLog(`\n✅ Pulizia completata!`, 'success');
    addLog(`   File eliminati : ${totalFiles.toLocaleString('it-IT')}`, 'success');
    addLog(`   Spazio liberato: ${formattedSize}`, 'success');

    showToast(`✅ Liberati ${formattedSize} (${totalFiles} file)`, 'success');
    window.electronAPI.removeCleanListeners();
    setTimeout(() => setProgress(0, ''), 2000);
  });

  console.log('[RENDERER] Invio evento startClean con:', cats);
  window.electronAPI.startClean(cats);
}

// ─── Progress ─────────────────────────────────────────────────────────────────
function setProgress(pct, label) {
  document.getElementById('progressFill').style.width  = `${pct}%`;
  document.getElementById('progressLabel').textContent = label;
}

function setBusy(busy) {
  document.getElementById('btnScan').disabled    = busy;
  document.getElementById('btnQuickScan').disabled = busy;
  if (!busy) document.getElementById('btnScan').disabled = false;
}

// ─── Dashboard stats ──────────────────────────────────────────────────────────
function updateDashboardStats() {
  document.getElementById('statLastCleaned').textContent = fmtDate(state.lastCleaned);
  document.getElementById('statTotalCleaned').textContent = fmtSize(state.totalCleaned);
  document.getElementById('statTotalFiles').textContent   = state.totalFiles.toLocaleString('it-IT');
}

// ─── Cronologia ───────────────────────────────────────────────────────────────
function renderHistory() {
  const list = document.getElementById('historyList');
  if (state.history.length === 0) {
    list.innerHTML = `<div class="empty-state"><i class="ti ti-history"></i><p>Nessuna pulizia effettuata ancora.</p></div>`;
    return;
  }
  list.innerHTML = state.history.map(item => `
    <div class="history-item">
      <div class="history-icon"><i class="ti ti-check"></i></div>
      <div class="history-info">
        <h4>${fmtDate(item.date)}</h4>
        <p>${item.cats?.join(', ') || ''} · ${item.files?.toLocaleString('it-IT') || 0} file eliminati</p>
      </div>
      <div class="history-size">${item.formattedSize}</div>
    </div>
  `).join('');
}

// ─── Modal ────────────────────────────────────────────────────────────────────
let modalCallback = null;
function showModal(title, body, onConfirm) {
  console.log('[RENDERER] showModal, onConfirm è:', onConfirm);
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = body;
  document.getElementById('modalOverlay').style.display = 'flex';
  modalCallback = onConfirm;
}
function hideModal() {
  document.getElementById('modalOverlay').style.display = 'none';
  modalCallback = null;
}
document.getElementById('modalCancel') ?.addEventListener('click', hideModal);
document.getElementById('modalConfirm')?.addEventListener('click', () => {
  console.log('[RENDERER] Pulsante Elimina cliccato');
  const cb = modalCallback;
  hideModal();
  if (cb && typeof cb === 'function') {
    console.log('[RENDERER] Chiamo modalCallback');
    cb();
  } else {
    console.error('[RENDERER] modalCallback non è una funzione:', cb);
  }
});
document.getElementById('modalOverlay')?.addEventListener('click', (e) => {
  if (e.target === document.getElementById('modalOverlay')) hideModal();
});

// ─── Event listeners ──────────────────────────────────────────────────────────
document.getElementById('btnScan')     ?.addEventListener('click', runScan);
document.getElementById('btnClean')    ?.addEventListener('click', runClean);
document.getElementById('btnClearLog') ?.addEventListener('click', clearLog);

document.getElementById('btnQuickScan')?.addEventListener('click', () => {
  document.querySelectorAll('.cat-card').forEach(c => {
    if (['temp','browser','recycle'].includes(c.dataset.cat)) c.classList.add('selected');
    else c.classList.remove('selected');
  });
  switchTab('cleaner');
  setTimeout(runScan, 100);
});

document.getElementById('btnResetStats')?.addEventListener('click', () => {
  showModal(
    'Azzera statistiche',
    'Sei sicuro di voler azzerare tutta la cronologia e le statistiche?',
    () => {
      state.history      = [];
      state.totalCleaned = 0;
      state.totalFiles   = 0;
      state.lastCleaned  = null;
      localStorage.removeItem('cleanHistory');
      localStorage.removeItem('totalCleanedBytes');
      localStorage.removeItem('totalCleanedFiles');
      localStorage.removeItem('lastCleaned');
      updateDashboardStats();
      renderHistory();
      showToast('Statistiche azzerate.', 'info');
    }
  );
});

document.getElementById('infoOS').textContent = navigator.platform || 'Windows';

// ─── Init ─────────────────────────────────────────────────────────────────────
(async function init() {
  await refreshDiskInfo();
  updateDashboardStats();
  renderHistory();
  addLog('PC Cleaner Pro pronto. Seleziona le categorie e avvia la scansione.');
})();