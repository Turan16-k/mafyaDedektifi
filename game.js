/* ============================================================
   MAFYA / KURTADAM - SESLİ ANLATICI (tek cihaz)
   ============================================================ */
const $ = (id) => document.getElementById(id);

const ROLES = {
  kurtadam: { emoji: "🐺", title: "Kurtadam", desc: "Her gece diğer kurtadamlarla birlikte bir köylüyü öldürürsün. Gündüz köylü gibi davran, kimliğini gizle.", team: "wolf" },
  doktor:   { emoji: "🩺", title: "Doktor", desc: "Her gece bir kişiyi kurtadam saldırısından korursun. Kendini de koruyabilirsin.", team: "town" },
  medyum:   { emoji: "🔮", title: "Medyum (Kahin)", desc: "Her gece bir kişinin kurtadam mı köylü mü olduğunu öğrenirsin.", team: "town" },
  koylu:    { emoji: "🧑‍🌾", title: "Köylü", desc: "Özel gücün yok. Tartışmalarda mantığınla kurtadamları bul ve astır.", team: "town" },
};

const state = {
  players: [],        // { name, role, alive }
  revealIndex: 0,
  nightNo: 0,
  wolfTarget: null,
  doctorTarget: null,
  picker: { selected: null, onConfirm: null },
};

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $(id).classList.add("active");
}
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function alivePlayers() { return state.players.filter((p) => p.alive); }
function aliveWolves() { return alivePlayers().filter((p) => p.role === "kurtadam"); }

/* ============================================================
   KURULUM
   ============================================================ */
function renderPlayerInputs() {
  const list = $("players-list");
  list.innerHTML = "";
  state.setupNames.forEach((name, i) => {
    const row = document.createElement("div");
    row.className = "player-row";
    row.innerHTML = `
      <input type="text" value="${escapeAttr(name)}" maxlength="16" data-i="${i}" />
      <button class="btn-remove" data-rm="${i}" title="Kaldır">✕</button>`;
    list.appendChild(row);
  });
  list.querySelectorAll("input").forEach((inp) => {
    inp.addEventListener("input", (e) => { state.setupNames[+e.target.dataset.i] = e.target.value; updateRoleSummary(); });
  });
  list.querySelectorAll("[data-rm]").forEach((b) => {
    b.addEventListener("click", (e) => {
      if (state.setupNames.length <= 4) return;
      state.setupNames.splice(+e.target.dataset.rm, 1);
      renderPlayerInputs(); updateRoleSummary();
    });
  });
  updateRoleSummary();
}

function updateRoleSummary() {
  const total = state.setupNames.length;
  const wolves = clamp(parseInt($("wolf-count").value, 10) || 1, 1, Math.max(1, Math.floor((total - 1) / 2)));
  $("wolf-count").value = wolves;
  const doc = $("has-doctor").checked ? 1 : 0;
  const seer = $("has-seer").checked ? 1 : 0;
  const villagers = total - wolves - doc - seer;
  let msg = `<b>${total}</b> oyuncu: ${wolves} 🐺 kurtadam`;
  if (doc) msg += ", 1 🩺 doktor";
  if (seer) msg += ", 1 🔮 medyum";
  msg += `, <b>${villagers}</b> 🧑‍🌾 köylü.`;
  if (villagers < 0) msg = `<span style="color:var(--bad)">Çok fazla özel rol! Daha fazla oyuncu ekle.</span>`;
  $("role-summary").innerHTML = msg;
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function startGame() {
  const names = state.setupNames.map((n, i) => (n.trim() || `Oyuncu ${i + 1}`));
  const total = names.length;
  const wolves = clamp(parseInt($("wolf-count").value, 10) || 1, 1, Math.floor((total - 1) / 2));
  const doc = $("has-doctor").checked ? 1 : 0;
  const seer = $("has-seer").checked ? 1 : 0;
  if (total - wolves - doc - seer < 0) { alert("Çok fazla özel rol var. Daha fazla oyuncu ekleyin."); return; }

  const roleBag = [];
  for (let i = 0; i < wolves; i++) roleBag.push("kurtadam");
  if (doc) roleBag.push("doktor");
  if (seer) roleBag.push("medyum");
  while (roleBag.length < total) roleBag.push("koylu");

  const shuffledRoles = shuffle(roleBag);
  state.players = names.map((name, i) => ({ name, role: shuffledRoles[i], alive: true }));
  state.revealIndex = 0;
  state.nightNo = 0;
  showReveal();
}

/* ============================================================
   ROL GÖSTERME (basılı tut)
   ============================================================ */
function showReveal() {
  const p = state.players[state.revealIndex];
  $("reveal-player").textContent = p.name;
  const r = ROLES[p.role];
  $("role-emoji").textContent = r.emoji;
  $("role-title").textContent = r.title;
  $("role-desc").textContent = r.desc;
  $("role-card").classList.remove("show");
  $("reveal-next-btn").textContent = state.revealIndex < state.players.length - 1 ? "Gördüm, Sıradaki" : "Gördüm, Oyun Başlasın";
  showScreen("reveal-screen");
}
function revealNext() {
  state.revealIndex++;
  if (state.revealIndex >= state.players.length) startNight();
  else showReveal();
}

/* ============================================================
   GENEL OYUNCU SEÇİCİ
   ============================================================ */
function renderPicker(gridEl, candidates, confirmBtn) {
  state.picker.selected = null;
  confirmBtn.disabled = true;
  gridEl.innerHTML = "";
  candidates.forEach((p) => {
    const cell = document.createElement("div");
    cell.className = "pick-cell";
    cell.textContent = p.name;
    cell.addEventListener("click", () => {
      gridEl.querySelectorAll(".pick-cell").forEach((c) => c.classList.remove("selected"));
      cell.classList.add("selected");
      state.picker.selected = p;
      confirmBtn.disabled = false;
    });
    gridEl.appendChild(cell);
  });
}

/* ============================================================
   GECE
   ============================================================ */
function startNight() {
  state.nightNo++;
  state.wolfTarget = null;
  state.doctorTarget = null;
  $("phase-icon").textContent = "🌙";
  $("phase-title").textContent = `${state.nightNo}. Gece`;
  $("phase-text").innerHTML = "Herkes gözünü kapasın / telefona bakmasın. Anlatıcı (uygulama) sırayla rolleri uyandıracak.";
  setPhaseNext(wolfStep);
  showScreen("phase-screen");
}

function wolfStep() {
  $("action-icon").textContent = "🐺";
  $("action-title").textContent = "Kurtadamlar";
  $("action-text").textContent = "Kurtadamlar uyansın ve birlikte bir kurban seçsin.";
  const targets = alivePlayers().filter((p) => p.role !== "kurtadam");
  renderPicker($("pick-grid"), targets, $("action-confirm-btn"));
  setActionHandlers((sel) => {
    state.wolfTarget = sel ? sel.name : null;
    afterWolf();
  }, true);
  showScreen("action-screen");
}

function afterWolf() {
  if (aliveSeer()) seerStep();
  else if (aliveDoctor()) doctorStep();
  else resolveNight();
}

function seerStep() {
  $("action-icon").textContent = "🔮";
  $("action-title").textContent = "Medyum";
  $("action-text").textContent = "Medyum uyansın ve sorgulamak istediği kişiyi seçsin.";
  const targets = alivePlayers().filter((p) => p.role !== "medyum");
  renderPicker($("pick-grid"), targets, $("action-confirm-btn"));
  setActionHandlers((sel) => {
    if (!sel) { afterSeer(); return; }
    const isWolf = sel.role === "kurtadam";
    $("seer-name").textContent = aliveSeer().name;
    $("seer-target").textContent = sel.name;
    $("seer-emoji").textContent = isWolf ? "🐺" : "🧑‍🌾";
    $("seer-verdict").innerHTML = isWolf
      ? '<span style="color:var(--bad);font-weight:800">KURTADAM!</span>'
      : '<span style="color:var(--ok);font-weight:800">Köylü (masum)</span>';
    $("seer-result-card").classList.remove("show");
    showScreen("seer-screen");
  }, true);
  showScreen("action-screen");
}
function afterSeer() { if (aliveDoctor()) doctorStep(); else resolveNight(); }

function doctorStep() {
  $("action-icon").textContent = "🩺";
  $("action-title").textContent = "Doktor";
  $("action-text").textContent = "Doktor uyansın ve korumak istediği kişiyi seçsin (kendini de seçebilir).";
  renderPicker($("pick-grid"), alivePlayers(), $("action-confirm-btn"));
  setActionHandlers((sel) => {
    state.doctorTarget = sel ? sel.name : null;
    resolveNight();
  }, true);
  showScreen("action-screen");
}

function resolveNight() {
  let killedName = null;
  if (state.wolfTarget && state.wolfTarget !== state.doctorTarget) {
    const victim = state.players.find((p) => p.name === state.wolfTarget && p.alive);
    if (victim) { victim.alive = false; killedName = victim.name; }
  }
  $("phase-icon").textContent = "☀️";
  $("phase-title").textContent = "Sabah oldu";
  if (killedName) {
    $("phase-text").innerHTML = `Gece <b class="dead">${escapeHtml(killedName)}</b> öldürüldü. 💀`;
  } else if (state.wolfTarget && state.wolfTarget === state.doctorTarget) {
    $("phase-text").innerHTML = `Kurtadamlar saldırdı ama doktor <b class="safe">tam zamanında kurtardı!</b> Kimse ölmedi.`;
  } else {
    $("phase-text").innerHTML = "Sakin bir geceydi, kimse ölmedi.";
  }

  if (checkWin()) return;
  setPhaseNext(dayVote);
  showScreen("phase-screen");
}

/* ============================================================
   GÜNDÜZ OYLAMA
   ============================================================ */
function dayVote() {
  renderPicker($("vote-grid"), alivePlayers(), $("vote-confirm-btn"));
  showScreen("vote-screen");
}

function resolveVote(sel) {
  if (sel) {
    const target = state.players.find((p) => p.name === sel.name);
    target.alive = false;
    const r = ROLES[target.role];
    $("phase-icon").textContent = "⚖️";
    $("phase-title").textContent = `${target.name} asıldı`;
    $("phase-text").innerHTML = `${escapeHtml(target.name)} aslında <b>${r.emoji} ${r.title}</b>'ydi.`;
  } else {
    $("phase-icon").textContent = "🤝";
    $("phase-title").textContent = "Kimse asılmadı";
    $("phase-text").innerHTML = "Kasaba bu gün kimseyi asmamaya karar verdi.";
  }
  if (checkWin()) return;
  setPhaseNext(startNight);
  showScreen("phase-screen");
}

/* ============================================================
   KAZANMA KONTROLÜ
   ============================================================ */
function checkWin() {
  const wolves = aliveWolves().length;
  const others = alivePlayers().length - wolves;
  if (wolves === 0) { endGame("town"); return true; }
  if (wolves >= others) { endGame("wolf"); return true; }
  return false;
}

function endGame(winner) {
  $("winner-emoji").textContent = winner === "wolf" ? "🐺" : "🧑‍🌾";
  $("winner-name").textContent = winner === "wolf" ? "Kurtadamlar Kazandı!" : "Köylüler Kazandı!";
  $("winner-text").textContent = winner === "wolf"
    ? "Kurtadamlar kasabayı ele geçirdi."
    : "Tüm kurtadamlar temizlendi, kasaba kurtuldu.";
  const roster = $("final-roster");
  roster.innerHTML = "";
  state.players.forEach((p) => {
    const r = ROLES[p.role];
    const row = document.createElement("div");
    row.className = "roster-row" + (p.alive ? "" : " dead") + (p.role === "kurtadam" ? " wolf" : "");
    row.innerHTML = `<span class="r-name">${escapeHtml(p.name)} ${p.alive ? "" : "💀"}</span>
                     <span class="r-role">${r.emoji} ${r.title}</span>`;
    roster.appendChild(row);
  });
  showScreen("winner-screen");
}

/* ============================================================
   YARDIMCILAR
   ============================================================ */
function aliveSeer() { return alivePlayers().find((p) => p.role === "medyum"); }
function aliveDoctor() { return alivePlayers().find((p) => p.role === "doktor"); }

let phaseNextFn = null;
function setPhaseNext(fn) { phaseNextFn = fn; }

let actionConfirmFn = null;
function setActionHandlers(onDone) {
  actionConfirmFn = onDone;
}

function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m])); }
function escapeAttr(s) { return escapeHtml(s); }

/* ============================================================
   BASILI TUT (rol kartları)
   ============================================================ */
function bindHold(cardEl) {
  const show = () => cardEl.classList.add("show");
  const hide = () => cardEl.classList.remove("show");
  cardEl.addEventListener("mousedown", show);
  cardEl.addEventListener("mouseup", hide);
  cardEl.addEventListener("mouseleave", hide);
  cardEl.addEventListener("touchstart", (e) => { e.preventDefault(); show(); }, { passive: false });
  cardEl.addEventListener("touchend", (e) => { e.preventDefault(); hide(); });
}

/* ============================================================
   OLAYLAR
   ============================================================ */
state.setupNames = ["Oyuncu 1", "Oyuncu 2", "Oyuncu 3", "Oyuncu 4", "Oyuncu 5", "Oyuncu 6"];
renderPlayerInputs();
bindHold($("role-card"));
bindHold($("seer-result-card"));

$("add-player-btn").addEventListener("click", () => {
  if (state.setupNames.length >= 16) return;
  state.setupNames.push(`Oyuncu ${state.setupNames.length + 1}`);
  renderPlayerInputs();
});
$("wolf-count").addEventListener("input", updateRoleSummary);
$("has-doctor").addEventListener("change", updateRoleSummary);
$("has-seer").addEventListener("change", updateRoleSummary);
$("start-game-btn").addEventListener("click", startGame);
$("reveal-next-btn").addEventListener("click", revealNext);
$("phase-next-btn").addEventListener("click", () => { if (phaseNextFn) phaseNextFn(); });

$("action-confirm-btn").addEventListener("click", () => { if (actionConfirmFn) actionConfirmFn(state.picker.selected); });
$("action-skip-btn").addEventListener("click", () => { if (actionConfirmFn) actionConfirmFn(null); });
$("seer-next-btn").addEventListener("click", afterSeer);

$("vote-confirm-btn").addEventListener("click", () => resolveVote(state.picker.selected));
$("vote-skip-btn").addEventListener("click", () => resolveVote(null));

$("play-again-btn").addEventListener("click", () => {
  state.players.forEach((p) => (p.alive = true));
  // rolleri yeniden karıştır
  const roles = shuffle(state.players.map((p) => p.role));
  state.players.forEach((p, i) => (p.role = roles[i]));
  state.revealIndex = 0; state.nightNo = 0;
  showReveal();
});
$("back-setup-btn").addEventListener("click", () => showScreen("setup-screen"));
