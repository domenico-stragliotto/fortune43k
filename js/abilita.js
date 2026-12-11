/* Albero delle abilità — portato dalla cartella "abilita" dentro il sito.
   Dati: data/abilita.json (estratti dai Codex). Colonne = gradi, linee = prerequisiti. */
(function () {
  const RANKS = {
    ciurma: ["Mozzo", "Marinaio", "Mastro Marinaio", "Corsaro"],
    aeldari: ["Mozzo", "Marinaio", "Mastro Marinaio", "Corsaro"],
    filibuztieri: ["Mozzo", "Marinaio", "Mastro Marinaio", "Corsaro"],
    admech: ["Novizio Tecnoprete", "Tecnoprete", "Explorator", "Explorator Manager"],
    servitori: ["Iniziato di Servizio", "Adepto", "Adepto Veterano", "Custode del Capitolo"],
    guardia: ["Scout", "Confratello", "Confratello Veterano", "Veterano di Compagnia"]
  };
  const TABS = [
    { id: "ciurma", label: "Ciurma Corsara", src: "Codex Mercanti Corsari + Alchemicus", f: ["mercanti", "alchemicus"] },
    { id: "aeldari", label: "Aeldari Outcast", src: "Codex Aeldari", f: ["aeldari"] },
    { id: "filibuztieri", label: "Filibuztieri", src: "Codex Filibuztieri", f: ["filibuztieri"] },
    { id: "admech", label: "Adeptus Mechanicus", src: "Codex Adeptus Mechanicus", f: ["admech"] },
    { id: "servitori", label: "Servitori del Capitolo", src: "Codex Servitori del Capitolo", f: ["servitori"] },
    { id: "guardia", label: "Guardia del Corvo", src: "Codex Guardia del Corvo", f: ["guardia"] }
  ];
  const FNAME = { mercanti: "Ciurma Corsara", alchemicus: "Alchemicus", aeldari: "Aeldari", filibuztieri: "Filibuztieri", admech: "Adeptus Mechanicus", servitori: "Servitori del Capitolo", guardia: "Guardia del Corvo" };
  const CATORDER = ["Alchimia", "Armi", "Armature", "Fisiche", "Mediche", "Tattiche", "Sociali", "Fede", "Psioniche", "Abilità"];
  const W = 208, H = 58, GX = 64, GY = 10, HEADPAD = 14, CATH = 26;

  let DATA = null, BY = {}, KIDS = {}, root = null;
  const st = { tab: "ciurma", cat: "__all", q: "", adv: false, sel: null, hover: null, hits: [], hi: 0 };
  const $ = (id) => root.querySelector("#sk-" + id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const rc = (g) => "var(--sk-r" + Math.max(0, Math.min(3, g)) + ")";

  function ancestors(id, acc = new Set()) { ((BY[id] && BY[id].r) || []).forEach((p) => { if (BY[p] && !acc.has(p)) { acc.add(p); ancestors(p, acc); } }); return acc; }
  function descendants(id, acc = new Set()) { (KIDS[id] || []).forEach((c) => { if (!acc.has(c)) { acc.add(c); descendants(c, acc); } }); return acc; }
  const tabDef = () => TABS.find((t) => t.id === st.tab);
  const tabSkills = () => { const f = tabDef().f; return DATA.filter((s) => f.includes(s.f)); };

  async function loadData() {
    if (DATA) return;
    const r = await fetch("data/abilita.json?v=2");
    if (!r.ok) throw new Error("abilita " + r.status);
    DATA = await r.json();
    DATA.forEach((s) => { BY[s.id] = s; s.r = s.r || []; s.x = s.x || []; });
    DATA.forEach((s) => s.r.forEach((p) => { (KIDS[p] = KIDS[p] || []).push(s.id); }));
  }

  function buildTabs() {
    $("tabs").innerHTML = TABS.map((t) => {
      const n = DATA.filter((s) => t.f.includes(s.f)).length;
      return `<a href="#/abilita/${t.id}" class="${t.id === st.tab ? "on" : ""}" role="tab" aria-selected="${t.id === st.tab}">${esc(t.label)}<small>${n}</small></a>`;
    }).join("");
  }
  function buildCats() {
    const list = tabSkills();
    const cats = [...new Set(list.map((s) => s.c))].sort((a, b) => CATORDER.indexOf(a) - CATORDER.indexOf(b));
    const el = $("cats");
    if (cats.length < 2) { el.innerHTML = ""; st.cat = "__all"; return; }
    const mk = (id, label, n) => `<button class="chip${st.cat === id ? " on" : ""}" data-cat="${esc(id)}" aria-pressed="${st.cat === id}">${esc(label)} <small>${n}</small></button>`;
    el.innerHTML = mk("__all", "Tutte", list.length) + cats.map((c) => mk(c, c, list.filter((s) => s.c === c).length)).join("");
    el.querySelectorAll("[data-cat]").forEach((b) => b.onclick = () => { st.cat = b.dataset.cat; render(); });
  }

  function layout() {
    const list = tabSkills();
    const vis = st.cat === "__all" ? list.slice() : list.filter((s) => s.c === st.cat);
    const ids = new Set(vis.map((s) => s.id));
    const ghosts = new Set();
    vis.forEach((s) => ancestors(s.id).forEach((a) => { if (!ids.has(a)) ghosts.add(a); }));
    const nodes = [...vis.map((s) => ({ s, ghost: false })), ...[...ghosts].map((id) => ({ s: BY[id], ghost: true }))];
    const ncol = 4; const cols = [...Array(ncol)].map(() => []);
    nodes.forEach((n) => cols[Math.max(0, Math.min(n.s.g, 3))].push(n));
    const pos = {};
    const grouped = st.cat === "__all" && new Set(vis.map((s) => s.c)).size > 1;
    const orig = new Map(DATA.map((s, i) => [s.id, i]));
    const catRank = (n) => n.ghost ? -1 : CATORDER.indexOf(n.s.c);
    cols.forEach((c) => c.sort((a, b) => (grouped ? catRank(a) - catRank(b) : 0) || orig.get(a.s.id) - orig.get(b.s.id)));
    function stack() {
      cols.forEach((c, ci) => {
        let y = HEADPAD, lastCat = null;
        c.forEach((n) => {
          const cat = n.ghost ? "__ghost" : n.s.c;
          if (grouped && cat !== lastCat) { y += CATH; lastCat = cat; }
          n.x = ci * (W + GX) + 8; n.y = y; pos[n.s.id] = n; y += H + GY;
        });
        c.h = y;
      });
    }
    stack();
    // allinea ogni abilità all'altezza media dei suoi prerequisiti (3 passate)
    for (let pass = 0; pass < 3; pass++) {
      cols.forEach((c) => {
        const key = (n) => { const ps = (n.s.r || []).map((p) => pos[p]).filter(Boolean); return ps.length ? ps.reduce((a, p) => a + p.y, 0) / ps.length : null; };
        const keyed = c.map((n, i) => ({ n, k: key(n), i }));
        const cat = (n) => grouped ? (n.ghost ? -1 : catRank(n)) : 0;
        keyed.sort((a, b) => cat(a.n) - cat(b.n) || ((a.k == null ? 1e9 : a.k) - (b.k == null ? 1e9 : b.k)) || a.i - b.i);
        c.splice(0, c.length, ...keyed.map((x) => x.n));
        stack();
      });
    }
    const height = Math.max(...cols.map((c) => c.h || 0)) + 10;
    const cathead = [];
    if (grouped) cols.forEach((c, ci) => { let last = null; c.forEach((n) => { const cat = n.ghost ? "Prerequisiti esterni" : n.s.c; if (cat !== last) { cathead.push({ x: ci * (W + GX) + 8, y: n.y - CATH + 2, t: cat }); last = cat; } }); });
    return { nodes, pos, height, cathead, ncol };
  }

  function render() {
    buildTabs(); buildCats();
    const adv = $("adv"); adv.classList.toggle("on", st.adv); adv.setAttribute("aria-pressed", st.adv);
    const L = layout(); const canvas = $("canvas");
    const totalW = L.ncol * (W + GX) - GX + 16;
    const ranks = RANKS[st.tab];
    let html = `<div class="sk-colhead" style="width:${totalW}px">` + ranks.map((r, i) => `<div style="--c:${rc(i)};width:${W + GX}px">${esc(r)}<small>Grado ${i + 1}</small></div>`).join("") + "</div>";
    html += `<div style="position:relative;height:${L.height}px;width:${totalW}px">`;
    L.cathead.forEach((h) => html += `<div class="sk-cathead" style="left:${h.x}px;top:${h.y}px;width:${W}px">${esc(h.t)}</div>`);
    html += `<svg class="sk-edges" id="sk-edges" width="${totalW}" height="${L.height}"></svg>`;
    L.nodes.forEach((n) => {
      const s = n.s;
      html += `<button class="sk-node${n.ghost ? " ghost" : ""}" data-id="${esc(s.id)}" style="--c:${rc(s.g)};left:${n.x}px;top:${n.y}px;width:${W}px;height:${H}px" title="${esc(s.n)}">` +
        `<span class="nm">${esc(s.n)}</span><span class="mt"><span class="px">${s.p} PX</span>` +
        (s.a ? '<span class="sk-mk">M</span>' : "") + (s.cr ? '<span class="sk-mk cr">C</span>' : "") +
        (n.ghost ? `<span class="gh">${esc(FNAME[s.f] === tabDef().label ? s.c : FNAME[s.f] + " · " + s.c)}</span>` : "") +
        "</span></button>";
    });
    html += "</div>";
    canvas.innerHTML = html;
    drawEdges(L);
    canvas.querySelectorAll(".sk-node").forEach((b) => {
      b.onclick = () => { st.sel = st.sel === b.dataset.id ? null : b.dataset.id; highlight(); panel(); };
      b.onpointerenter = (e) => { if (e.pointerType === "mouse" && !st.sel) { st.hover = b.dataset.id; highlight(); } };
      b.onpointerleave = (e) => { if (e.pointerType === "mouse" && !st.sel) { st.hover = null; highlight(); } };
    });
    highlight(); panel();
    $("foot").innerHTML = footNote();
  }
  function footNote() {
    const t = tabDef();
    let s = "Fonte: " + esc(t.src) + " (Regolamento Generico per progressione e abilità avanzate). ";
    if (t.id === "aeldari") s += "Gli Aeldari accedono anche alle abilità di grado Mozzo del Codex Mercanti Corsari. ";
    if (t.id === "guardia") s += "Le specializzazioni degli Space Marine hanno requisiti testuali, riportati nel dettaglio dove non sono collegabili. ";
    if (t.id === "servitori") s += "Il Codex Servitori del Capitolo riprende in larga parte l'elenco della Ciurma, con gradi diversi. ";
    return s + "Estratto automaticamente dai PDF: in caso di dubbio fa fede il manuale.";
  }

  function drawEdges(L) {
    const paths = [];
    L.nodes.forEach((n) => (n.s.r || []).forEach((pid) => {
      const p = L.pos[pid]; if (!p) return;
      const x1 = p.x + W, y1 = p.y + H / 2, x2 = n.x, y2 = n.y + H / 2;
      let d;
      if (n.x > p.x) { const mx = (x2 - x1) / 2; d = `M${x1} ${y1} C${x1 + mx} ${y1},${x2 - mx} ${y2},${x2} ${y2}`; }
      else { const bx = x1 + 22; d = `M${x1} ${y1} C${bx} ${y1},${bx} ${y2},${x1} ${y2}`; }
      paths.push({ from: pid, to: n.s.id, d, or: n.s.m === "or" });
    }));
    $("edges").innerHTML = paths.map((p) => `<path data-from="${esc(p.from)}" data-to="${esc(p.to)}" class="${p.or ? "or" : ""}" d="${p.d}"/>`).join("");
  }

  function highlight() {
    const id = st.sel || st.hover;
    const svg = $("edges");
    const q = st.q.trim().toLowerCase();
    let up = new Set(), down = new Set();
    if (id) { up = ancestors(id); down = descendants(id); }
    $("canvas").querySelectorAll(".sk-node").forEach((b) => {
      const s = BY[b.dataset.id];
      b.classList.remove("sel", "up", "down", "dim", "hit");
      let dim = false;
      if (id) { if (b.dataset.id === id) b.classList.add("sel"); else if (up.has(b.dataset.id)) b.classList.add("up"); else if (down.has(b.dataset.id)) b.classList.add("down"); else dim = true; }
      if (q) { const m = s.n.toLowerCase().includes(q) || (s.d || "").toLowerCase().includes(q); if (m) b.classList.add("hit"); else if (!id) dim = true; }
      if (st.adv && !s.a && !id) dim = true;
      if (dim) b.classList.add("dim");
    });
    svg.classList.toggle("dim", !!id);
    svg.querySelectorAll("path").forEach((p) => {
      p.classList.remove("up", "down");
      if (!id) return;
      const f = p.dataset.from, t = p.dataset.to;
      if (t === id || (up.has(t) && (up.has(f) || f === id))) p.classList.add("up");
      else if (f === id || (down.has(f) && down.has(t))) p.classList.add("down");
    });
    svg.querySelectorAll("path.up,path.down").forEach((p) => svg.appendChild(p));
    collectHits();
  }

  /* ---------- ricerca: elenco dei risultati, in ordine di lettura (dall'alto, poi da sinistra) ---------- */
  function collectHits() {
    const prevId = st.hits[st.hi] && st.hits[st.hi].dataset.id;
    st.hits = st.q.trim() ? [...$("canvas").querySelectorAll(".sk-node.hit")]
      .sort((a, b) => a.offsetTop - b.offsetTop || a.offsetLeft - b.offsetLeft) : [];
    const keep = st.hits.findIndex((b) => b.dataset.id === prevId);
    st.hi = keep >= 0 ? keep : 0;
    st.hits.forEach((b, i) => b.classList.toggle("cur", i === st.hi));
    updateFind();
  }
  function updateFind() {
    const box = $("find"); if (!box) return;
    const q = st.q.trim();
    box.hidden = !q;
    const n = st.hits.length;
    $("count").textContent = n ? `${st.hi + 1} di ${n}` : "nessun risultato";
    $("prev").disabled = $("next").disabled = n < 2;
  }
  function jump(delta) {
    const n = st.hits.length; if (!n) return;
    st.hi = ((st.hi + (delta || 0)) % n + n) % n;
    st.hits.forEach((b, i) => b.classList.toggle("cur", i === st.hi));
    updateFind();
    centerNode(st.hits[st.hi]);
  }
  // porta il nodo al centro dell'area dell'albero (e l'albero dentro lo schermo)
  function centerNode(b) {
    if (!b) return;
    const stage = $("stage");
    const sr = stage.getBoundingClientRect(), br = b.getBoundingClientRect();
    const head = (stage.querySelector(".sk-colhead") || {}).offsetHeight || 0;
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    // se anche la pagina deve scorrere, l'albero salta subito: due scorrimenti animati insieme si annullano
    const top = document.querySelector(".top");
    const topH = top ? top.offsetHeight : 64;
    document.documentElement.style.setProperty("--top-h", topH + "px");
    const bar = root.querySelector(".toolbar");
    const above = topH + (bar ? bar.offsetHeight : 0) + 10; // spazio occupato da menu + barra di ricerca fissi
    const pageMove = sr.top < above - 20 || sr.top > innerHeight * 0.6;
    stage.scrollTo({
      left: Math.max(0, stage.scrollLeft + br.left - sr.left - (stage.clientWidth - br.width) / 2),
      top: Math.max(0, stage.scrollTop + br.top - sr.top - head - (stage.clientHeight - head - br.height) / 2),
      behavior: smooth && !pageMove ? "smooth" : "auto"
    });
    if (pageMove) scrollTo({ top: scrollY + sr.top - above, behavior: smooth ? "smooth" : "auto" });
  }

  const lk = (id) => { const s = BY[id]; return `<button class="sk-lk" style="--c:${rc(s.g)}" data-go="${esc(id)}">${esc(s.n)} <span>${s.p} PX</span></button>`; };
  function panel() {
    const el = $("panel"); const id = st.sel;
    if (!id) {
      el.innerHTML = '<p class="where">Registro delle abilità</p><h2>Dettaglio</h2><p class="hint">Seleziona un\'abilità nell\'albero: qui trovi costo, grado, descrizione, ciò che serve prima e ciò che sblocca. Le abilità senza collegamenti si comprano subito, se hai i PX e il grado.</p>' +
        '<h3>Come si legge</h3><p class="small">Le colonne vanno dal grado più basso al più alto. Un\'abilità si compra solo dopo la promozione al suo grado. Quelle con <b>M</b> richiedono un maestro in gioco, cioè qualcuno che la conosca già da almeno tre live (Regolamento, "Abilità").</p>';
      return;
    }
    const s = BY[id];
    const ranks = s.f === "admech" ? RANKS.admech : s.f === "servitori" ? RANKS.servitori : s.f === "guardia" ? RANKS.guardia : RANKS.ciurma;
    const kids = [...(KIDS[id] || [])]; const reqs = s.r || [];
    let h = `<p class="where">${esc(FNAME[s.f])} · ${esc(s.c)}</p><h2>${esc(s.n)}</h2>`;
    h += `<div class="sk-tags"><span style="border-color:${rc(s.g)};color:${rc(s.g)}">${esc(ranks[Math.min(3, s.g)])} · grado ${s.g + 1}</span><span><b>${s.p} PX</b></span>` +
      (s.a ? '<span class="adv">Serve un maestro in gioco</span>' : "") + (s.cr ? "<span>Solo in creazione</span>" : "") + "</div>";
    h += `<p class="desc">${esc(s.d)}</p>`;
    if (reqs.length || s.x.length || s.t) {
      h += `<h3>Richiede${s.m === "or" && reqs.length > 1 ? " (una tra queste)" : ""}</h3>`;
      if (reqs.length) h += '<div class="sk-links">' + reqs.map(lk).join("") + "</div>";
      if (s.x.length) h += '<p class="small">Altro requisito: ' + s.x.map(esc).join("; ") + "</p>";
      if (s.t) h += '<p class="small">' + esc(s.t) + "</p>";
      if (s.im) h += '<p class="small">Il manuale non lo scrive, ma la numerazione lo sottintende.</p>';
    } else h += '<h3>Richiede</h3><p class="small">Nessuna abilità precedente.</p>';
    const ex = s.e || [], ext = s.et || [];
    if (ex.length || ext.length) {
      h += "<h3>Esclude / incompatibile con</h3>";
      if (ex.length) h += '<div class="sk-links">' + ex.filter((x) => BY[x]).map(lk).join("") + "</div>";
      if (ext.length) h += '<p class="small">' + ext.map(esc).join("; ") + "</p>";
    }
    h += "<h3>Sblocca</h3>" + (kids.length ? '<div class="sk-links">' + kids.map(lk).join("") + "</div>" : '<p class="small">Nessuna abilità a valle.</p>');
    el.innerHTML = h;
    el.querySelectorAll("[data-go]").forEach((b) => b.onclick = () => goTo(b.dataset.go));
  }
  function goTo(id) {
    const s = BY[id];
    const tab = TABS.find((t) => t.f.includes(s.f));
    st.sel = id;
    if (tab.id !== st.tab) { st.cat = "__all"; location.hash = "#/abilita/" + tab.id; return; } // il router ridisegna e mantiene la selezione
    if (st.cat !== "__all" && s.c !== st.cat && !$("canvas").querySelector('[data-id="' + CSS.escape(id) + '"]')) st.cat = "__all";
    render(); scrollToSel();
  }
  function scrollToSel() {
    if (st.sel) { centerNode($("canvas").querySelector('[data-id="' + CSS.escape(st.sel) + '"]')); return; }
    if (st.q.trim()) jump(0);
  }

  async function mount(container, tabId, inPlace) {
    root = container;
    if (inPlace && DATA && $("canvas")) {
      // solo cambio di fazione: ridisegna l'albero senza ricostruire la pagina
      const next = TABS.some((t) => t.id === tabId) ? tabId : st.tab;
      if (next !== st.tab) { st.tab = next; st.cat = "__all"; if (st.sel && !tabDef().f.includes((BY[st.sel] || {}).f)) st.sel = null; $("stage").scrollTo(0, 0); }
      render(); scrollToSel();
      return;
    }
    container.innerHTML = `<section class="section skills"><div class="wrap-wide">
      <div class="section-head"><h1 class="plaque">Albero delle abilità</h1><p>Le abilità di ogni fazione, ordinate per grado. Tocca un'abilità per vedere cosa richiede e cosa sblocca.</p></div>
      <div class="loading"><span class="cog" aria-hidden="true"></span>Consultazione del registro…</div>
    </div></section>`;
    try { await loadData(); }
    catch (e) { container.querySelector(".loading").textContent = "Impossibile caricare le abilità."; return; }
    if (tabId && TABS.some((t) => t.id === tabId)) {
      if (tabId !== st.tab) { st.tab = tabId; st.cat = "__all"; if (st.sel && !tabDef().f.includes((BY[st.sel] || {}).f)) st.sel = null; }
    }
    container.querySelector(".loading").outerHTML = `
      <nav class="acts-tabs sk-tabs" id="sk-tabs" role="tablist" aria-label="Fazione"></nav>
      <div class="toolbar">
        <label class="search"><input id="sk-q" type="search" placeholder="Cerca un'abilità…" aria-label="Cerca un'abilità" value="${esc(st.q)}"></label>
        <div class="sk-find" id="sk-find" hidden>
          <span id="sk-count" class="mono" aria-live="polite"></span>
          <button type="button" id="sk-prev" aria-label="Risultato precedente" title="Precedente (Maiusc+Invio)">▲</button>
          <button type="button" id="sk-next" aria-label="Risultato successivo" title="Successivo (Invio)">▼</button>
        </div>
        <button class="chip" id="sk-adv" aria-pressed="false">Solo con maestro</button>
      </div>
      <div class="filters sk-cats" id="sk-cats" aria-label="Categoria"></div>
      <div class="sk-legend">
        <span><i class="sw up"></i>prerequisiti (a monte)</span>
        <span><i class="sw down"></i>sblocca (a valle)</span>
        <span><i class="sw dash"></i>ne serve una tra le collegate</span>
        <span><span class="sk-mk">M</span>serve un maestro</span>
        <span><span class="sk-mk cr">C</span>solo in creazione</span>
      </div>
      <div class="sk-main">
        <div class="sk-stage" id="sk-stage"><div id="sk-canvas"></div></div>
        <aside class="sk-panel" id="sk-panel" aria-live="polite"></aside>
      </div>
      <p class="sk-foot" id="sk-foot"></p>`;
    { const t = document.querySelector(".top"); if (t) document.documentElement.style.setProperty("--top-h", t.offsetHeight + "px"); }
    $("q").addEventListener("input", (e) => { st.q = e.target.value; st.hits = []; highlight(); jump(0); });
    $("q").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); jump(e.shiftKey ? -1 : 1); } });
    $("prev").onclick = () => jump(-1);
    $("next").onclick = () => jump(1);
    $("adv").onclick = () => { st.adv = !st.adv; render(); };
    render(); scrollToSel();
  }

  window.F43KAbilita = { mount };
})();
