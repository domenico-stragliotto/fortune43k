/* Builder del PG: scelta delle abilità per grado, con prerequisiti, incompatibilità e PX.
   Usa le abilità di data/abilita.json e il calcolo dei live di carriere.js. */
(function () {
  "use strict";
  const CREW = ["Mozzo", "Marinaio", "Mastro Marinaio", "Corsaro"], ADM = ["Novizio Tecnoprete", "Tecnoprete", "Explorator", "Explorator Manager"],
    SERV = ["Iniziato di Servizio", "Adepto", "Adepto Veterano", "Custode del Capitolo"], AST = ["Scout", "Confratello", "Confratello Veterano", "Veterano di Compagnia"];
  // f: codex accessibili; il primo vince quando due codex hanno la stessa abilità
  const TYPES = [
    { id: "ciurma", n: "Umano della Ciurma", ranks: CREW, f: ["mercanti", "alchemicus"] },
    { id: "admech", n: "Tecnoprete della Ciurma", ranks: ADM, f: ["admech", "mercanti", "alchemicus"] },
    { id: "aeldari", n: "Aeldari Outcast", ranks: CREW, f: ["aeldari", "mercanti", "alchemicus"] },
    { id: "filibuztieri", n: "Orko Filibuztiere", ranks: CREW, f: ["filibuztieri", "mercanti"] },
    { id: "servitori", n: "Servitore del Capitolo", ranks: SERV, f: ["servitori", "alchemicus"] },
    { id: "admech2", n: "Tecnoprete del Capitolo", ranks: ADM, f: ["admech", "servitori", "alchemicus"] },
    { id: "guardia", n: "Space Marine", ranks: AST, f: ["guardia", "servitori", "admech", "alchemicus"] }
  ];
  const FN = { aeldari: "Aeldari", filibuztieri: "Filibuztieri", admech: "Mechanicus", guardia: "Astartes" };
  const CATS = ["Armi", "Armature", "Fisiche", "Mediche", "Alchimia", "Tattiche", "Sociali", "Fede", "Psioniche"];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const key = (id) => { const [f, k] = id.split(":"); return f === "guardia" ? k.split("~")[0] : k; };

  // refusi e requisiti che l'albero riporta solo come testo
  function fixed(s) {
    const k = key(s.id), crew = s.f === "mercanti" || s.f === "servitori";
    let r = s.r.map(key), or = s.m === "or", a = s.a;
    if (s.id === "filibuztieri:nob") r = ["addestramento fisico ii"];
    if (s.id === "filibuztieri:bezt shooty boy") r = ["loota"];
    if (s.id === "mercanti:tattiche e strategie iii") r = ["tattiche e strategie ii"];
    if (s.id === "admech:novizio tecnoprete") r = ["seguace dellomnissia"];
    if (crew && k === "colpo letale") r = ["uso avanzato armi ad una mano", "uso avanzato armi a due mani"];
    if (crew && k.startsWith("atto di fede")) { r = ["fanatico del credo imperiale"]; a = 1; }
    if (s.f === "alchemicus" && !r.includes("alchimista i")) r = r.concat("alchimista i");
    r = [...new Set(r)];
    if (r.length < 2) or = false;
    return { k, n: s.n, p: s.p, g: s.g, a, cr: s.cr, d: s.d, f: s.f, c: s.c === "Abilità" ? FN[s.f] : s.c, r: or ? [] : r, o: or ? r : [], src: s.r,
      no: s.id === "guardia:sensori integrati" ? "Richiede la specializzazione Reiver, che nel Codex non esiste." : "" };
  }

  function pool(ab, t) {
    const P = {}, byId = {};
    ab.forEach((s) => { byId[s.id] = s; });
    for (const f of t.f) for (const s of ab) {
      if (s.f !== f || P[key(s.id)]) continue;
      if (t.id === "filibuztieri" && f === "mercanti" && (!["Armi", "Armature", "Fisiche", "Tattiche", "Sociali"].includes(s.c) || key(s.id).startsWith("disciplina"))) continue;
      const x = fixed(s);
      if (t.id === "guardia") {
        if (f === "admech") x.gate = "addestramento tecnico";
        if (f === "servitori") {
          if (s.c === "Fede") continue;
          x.gate = s.c === "Mediche" ? "addestramento medico" : s.c === "Psioniche" ? "doti psioniche" : "gli occhi del capitolo";
        }
      }
      P[x.k] = x;
    }
    // tra due alternative ("A oppure B") resta solo quella dei codex del personaggio, se c'è
    for (const x of Object.values(P)) if (x.o.length) {
      const o = x.o.filter((k) => P[k]);
      if (o.length && o.length < x.o.length) { if (o.length > 1) x.o = o; else { x.r = x.r.concat(o); x.o = []; } }
    }
    // prerequisiti che stanno fuori dai codex del personaggio: restano acquistabili, ma segnalati
    const own = (x) => x.f === t.f[0] || x.out;
    let again = true;
    while (again) {
      again = false;
      for (const x of Object.values(P)) for (const k of x.r.concat(x.o)) {
        if (!P[k]) { const id = x.src.find((i) => key(i) === k) || "mercanti:" + k; if (byId[id]) { P[k] = Object.assign(fixed(byId[id]), { out: 1 }); again = true; } }
        else if (P[k].gate === "gli occhi del capitolo" && own(x)) { P[k].gate = ""; P[k].out = 1; again = true; }
      }
    }
    for (const x of Object.values(P)) if (x.gate && !x.r.includes(x.gate)) x.r = x.r.concat(x.gate);
    // un'abilità non arriva mai prima del grado dei suoi prerequisiti
    const eff = (x) => x.e !== undefined ? x.e : (x.e = x.g, x.e = Math.max(x.g, ...x.r.map((k) => eff(P[k])), x.o.length ? Math.min(...x.o.map((k) => eff(P[k]))) : 0));
    Object.values(P).forEach(eff);
    // chi prende Gli Occhi del Capitolo resta Scout: dei Servitori può avere solo il primo grado
    for (const k in P) if (P[k].gate === "gli occhi del capitolo" && P[k].e > 0) delete P[k];
    // incompatibilità
    const X = {}, no = (a, b) => { if (P[a] && P[b] && a !== b) { (X[a] = X[a] || new Set()).add(b); (X[b] = X[b] || new Set()).add(a); } };
    const all = (l) => l.forEach((a) => l.forEach((b) => no(a, b)));
    all(["multitasking bios", "multitasking logi", "multitasking machinomante"]);
    no("predicatore", "doti psioniche"); no("predicatore", "seguace dellomnissia"); no("doti psioniche", "psionico latente");
    no("mek boy", "pain boy"); if (t.id === "filibuztieri") no("mek boy", "cura intensiva");
    if (t.id === "guardia") {
      const sp = Object.keys(P).filter((k) => P[k].f === "guardia" && k.startsWith("specializzazione ")), M = "addestramento medico", T = "addestramento tecnico";
      all(sp); no(M, T);
      sp.forEach((k) => { if (!/apotecario/.test(k)) no(M, k); if (!/techmarine/.test(k)) no(T, k); });
      Object.keys(P).forEach((k) => { if (P[k].e > 0) no("gli occhi del capitolo", k); });
    }
    return { P, X };
  }

  // abilità da comprare per avere k, prerequisiti compresi (tra alternative sceglie la meno costosa)
  function need(P, k, have, acc) {
    acc = acc || [];
    if (have.has(k) || acc.includes(k)) return acc;
    const x = P[k];
    x.r.forEach((r) => need(P, r, have, acc));
    if (x.o.length && !x.o.some((r) => have.has(r) || acc.includes(r))) {
      const c = x.o.map((r) => need(P, r, have, acc.slice())).sort((a, b) => a.reduce((t, i) => t + P[i].p, 0) - b.reduce((t, i) => t + P[i].p, 0))[0];
      c.forEach((i) => { if (!acc.includes(i)) acc.push(i); });
    }
    acc.push(k);
    return acc;
  }
  function clash(P, X, k, have) { // motivo per cui k non si può aggiungere
    const l = need(P, k, have);
    for (const i of l) {
      if (P[i].no) return P[i].no;
      for (const j of X[i] || []) if (have.has(j) || l.includes(j)) return i === k ? `Incompatibile con ${P[j].n}.` : `Richiede ${P[i].n}, incompatibile con ${P[j].n}.`;
    }
    return "";
  }
  function drop(P, k, have) { // toglie k e tutto ciò che senza k non regge
    have.delete(k);
    for (let ch = true; ch;) { ch = false; for (const i of [...have]) { const x = P[i]; if (x.r.some((r) => !have.has(r)) || (x.o.length && !x.o.some((r) => have.has(r)))) { have.delete(i); ch = true; } } }
  }

  function render(box, ab, api) {
    const $ = (i) => box.querySelector("#bd-" + i), fmt = (x) => String(x).replace(".", ",");
    const st = { t: "ciurma", live: 12, sel: {}, cat: "", q: "", k: "", msg: "" };
    try {
      const o = JSON.parse(localStorage.getItem("f43k_builder") || "{}");
      if (TYPES.some((t) => t.id === o.t)) st.t = o.t;
      if (o.live >= 1 && o.live <= 12) st.live = o.live;
      if (o.sel && typeof o.sel === "object") st.sel = o.sel;
    } catch (e) { /* senza memoria il builder parte vuoto */ }
    const cache = {};
    let T, P, X, have;
    function load() {
      T = TYPES.find((t) => t.id === st.t);
      ({ P, X } = cache[T.id] = cache[T.id] || pool(ab, T));
      have = new Set();
      (Array.isArray(st.sel[T.id]) ? st.sel[T.id] : []).forEach((k) => { if (P[k] && !clash(P, X, k, have)) need(P, k, have).forEach((i) => have.add(i)); });
      st.cat = cats()[0]; st.k = "";
    }
    const cats = () => { const l = [...new Set(Object.values(P).map((x) => x.c))]; return l.sort((a, b) => CATS.indexOf(a) - CATS.indexOf(b)); };

    box.innerHTML = `<h2>Progetta il tuo PG</h2>
      <p>Scegli le abilità e guarda quando puoi comprarle. I prerequisiti si aggiungono da soli; togliendo un'abilità spariscono anche quelle che la richiedevano.</p>
      <div class="cr-ctl">
        <label for="bd-type">Personaggio<select id="bd-type">${TYPES.map((t) => `<option value="${t.id}">${t.n}</option>`).join("")}</select></label>
        <label for="bd-live">Fino al live<input id="bd-live" type="number" min="1" max="12"></label>
        <label for="bd-q">Cerca un'abilità<input id="bd-q" type="search" class="bd-q"></label>
        <button class="bd-btn" id="bd-clear">Svuota</button>
      </div>
      <div class="bd-chips" id="bd-cats" role="group" aria-label="Categoria"></div>
      <div class="bd-main"><div class="bd-cols" id="bd-cols"></div>
        <div class="bd-side"><aside class="cr-info" id="bd-info" aria-label="Cosa fa l'abilità"></aside><div class="bd-pg" id="bd-pg"></div></div></div>`;

    function plan() {
      const o = api.opt(), S = {};
      for (const k in P) S[k] = { g: P[k].e, p: P[k].p, a: P[k].a, r: P[k].r.concat(P[k].o) };
      const l = [...have].sort((a, b) => P[b].cr - P[a].cr);
      return { o, w: api.simulate(l, S, Object.assign({}, o, { max: st.live })).when };
    }
    function info(k) {
      const el = $("info"), x = P[k];
      if (!x) { el.innerHTML = "<p>Scegli un'abilità per leggere cosa fa.</p>"; return; }
      const on = have.has(k), l = on ? [] : need(P, k, have), tot = l.reduce((a, i) => a + P[i].p, 0), bad = on ? "" : clash(P, X, k, have);
      const req = x.r.map((r) => esc(P[r].n)).join(", ") + (x.o.length ? (x.r.length ? ", " : "") + x.o.map((r) => esc(P[r].n)).join(" oppure ") : "");
      el.innerHTML = `<h3>${esc(x.n)}</h3><p class="m">${x.p} PX · ${esc(T.ranks[x.e])}${x.a ? " · serve un maestro" : ""}${x.cr ? " · solo in creazione" : ""}</p><p>${esc(x.d)}</p>${req ? `<p><i>Richiede:</i> ${req}</p>` : ""}${x.out ? "<p><i>Non è nei codex di questo personaggio, ma un'altra sua abilità la richiede: chiedi conferma ai Master.</i></p>" : ""}${bad ? `<p><b>${esc(bad)}</b></p>` : `<button data-t="${esc(k)}">${on ? "Togli dal PG" : l.length > 1 ? `Aggiungi con i prerequisiti, ${tot} PX` : "Aggiungi al PG"}</button>`}`;
    }
    function draw() {
      st.sel[T.id] = [...have];
      try { localStorage.setItem("f43k_builder", JSON.stringify({ t: st.t, live: st.live, sel: st.sel })); } catch (e) { /* memoria non disponibile */ }
      $("type").value = st.t; $("live").value = st.live;
      const { o, w } = plan(), px = 10 + (st.live - 1) * o.gain, spent = [...have].reduce((a, k) => a + P[k].p, 0), left = px - spent;
      const q = st.q.trim().toLowerCase();
      $("cats").innerHTML = cats().map((c) => `<button data-c="${c}" aria-pressed="${!q && c === st.cat}">${c}</button>`).join("");
      const vis = Object.values(P).filter((x) => q ? (x.n + " " + x.d).toLowerCase().includes(q) : x.c === st.cat);
      $("cols").innerHTML = T.ranks.map((n, g) => `<section><h3 style="border-color:var(--r${g})">${n}<small>${o.gr[g] === 1 ? "dalla creazione" : "dal live " + o.gr[g]}</small></h3>${vis.filter((x) => x.e === g).map((x) => {
        const on = have.has(x.k), bad = !on && clash(P, X, x.k, have), miss = !on && need(P, x.k, have).length > 1;
        return `<div class="bd-i${on ? " on" : bad ? " bad" : miss ? " miss" : ""}"><button class="cr-s" data-s="${esc(x.k)}" aria-pressed="${x.k === st.k}"><span>${esc(x.n)} <span class="cr-tag">${x.p} PX${x.a ? " · maestro" : ""}</span></span></button>${bad ? "" : `<button class="cr-t" data-t="${esc(x.k)}" aria-label="${on ? "Togli" : "Aggiungi"} ${esc(x.n)}">${on ? "−" : "+"}</button>`}</div>`;
      }).join("") || '<p class="cr-small">Nessuna</p>'}</section>`).join("");
      const late = [...have].filter((k) => !w[k]);
      $("pg").innerHTML = `<h3>Il tuo PG</h3><p class="bd-px${left < 0 ? " over" : ""}"><b>${fmt(spent)}</b> di ${fmt(px)} PX al live ${st.live}${left < 0 ? `, ne mancano ${fmt(-left)}` : `, ${fmt(left)} liberi`}</p>${have.size ? T.ranks.map((n, g) => {
        const l = [...have].filter((k) => P[k].e === g).sort((a, b) => (w[a] || 99) - (w[b] || 99)); if (!l.length) return "";
        return `<h4><i class="cr-dot" style="background:var(--r${g})"></i>${n}, ${l.reduce((a, k) => a + P[k].p, 0)} PX</h4>${l.map((k) => `<div class="bd-r"><button class="cr-s" data-s="${esc(k)}" aria-pressed="${k === st.k}">${esc(P[k].n)}</button><span>${w[k] ? "live " + w[k] : "più tardi"}</span><button class="cr-t" data-t="${esc(k)}" aria-label="Togli ${esc(P[k].n)}">−</button></div>`).join("")}`;
      }).join("") : '<p class="cr-small">Ancora nessuna abilità. Premi + accanto a un\'abilità per aggiungerla.</p>'}${late.length ? `<p class="cr-small">${late.length === 1 ? "Un'abilità non rientra" : late.length + " abilità non rientrano"} entro il live ${st.live}, per PX, grado o maestro.</p>` : ""}<p class="cr-small" role="status">${esc(st.msg)}</p>`;
      info(st.k);
    }
    function toggle(k) {
      const before = new Set(have);
      if (have.has(k)) drop(P, k, have);
      else if (!clash(P, X, k, have)) need(P, k, have).forEach((i) => have.add(i));
      const diff = [...before].filter((i) => !have.has(i)).concat([...have].filter((i) => !before.has(i))).filter((i) => i !== k).map((i) => P[i].n);
      st.msg = diff.length ? (before.size > have.size ? "Tolte anche: " : "Aggiunte anche: ") + diff.join(", ") + "." : "";
      st.k = k;
    }
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const d = b.dataset, area = b.closest("#bd-cols,#bd-pg,#bd-info");
      if (d.c) { st.cat = d.c; st.q = $("q").value = ""; draw(); box.querySelector(`[data-c="${d.c}"]`).focus({ preventScroll: true }); return; }
      if (d.t) toggle(d.t); else if (d.s) st.k = d.s; else if (b.id === "bd-clear") { have.clear(); st.msg = ""; } else return;
      const keep = area ? `#${area.id} [${d.t ? "data-t" : "data-s"}="${d.t || d.s}"]` : "", sc = $("pg").scrollTop;
      draw(); $("pg").scrollTop = sc;
      const f = keep && (box.querySelector(keep) || $("info").querySelector("button")); if (f) f.focus({ preventScroll: true });
    });
    const at = (e) => { const b = e.target.closest("[data-s]"); return b && box.contains(b) ? b : null; };
    box.addEventListener("mouseover", (e) => { const b = at(e); if (b) info(b.dataset.s); });
    box.addEventListener("mouseout", (e) => { const b = at(e); if (b && !b.contains(e.relatedTarget)) info(st.k); });
    box.addEventListener("focusin", (e) => { const b = at(e); if (b) info(b.dataset.s); });
    $("type").onchange = (e) => { st.t = e.target.value; st.msg = ""; load(); draw(); };
    $("live").onchange = (e) => { st.live = Math.max(1, Math.min(12, Math.round(+e.target.value) || 12)); draw(); };
    $("q").oninput = (e) => { st.q = e.target.value; draw(); };
    load(); draw();

    return {
      draw,
      open(type, ids) { // porta qui una carriera
        st.t = type; load(); have.clear(); st.msg = "";
        ids.map(key).forEach((k) => { if (P[k] && !clash(P, X, k, have)) need(P, k, have).forEach((i) => have.add(i)); });
        const own = [...have].filter((k) => P[k].p); if (own.length) st.cat = P[own[own.length - 1]].c;
        draw(); box.scrollIntoView({ block: "start" }); $("type").focus({ preventScroll: true });
      }
    };
  }
  window.F43KBuilder = { render, pool, need, clash, drop, key, TYPES };
})();
