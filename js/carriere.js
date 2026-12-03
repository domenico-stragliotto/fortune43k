/* Carriere: costo in PX e tappe di ogni percorso.
   Dati: data/carriere.json (percorsi) + data/abilita.json (descrizioni). */
(function () {
  "use strict";
  function simulate(list,S,o){ // o:{start,gain,gr:[1,4,7,10],max}
    const when={},set=new Set(list),l=list.map((id,k)=>({id,k})).sort((a,b)=>S[a.id].g-S[b.id].g||a.k-b.k).map(x=>x.id);
    let spent=0,left=l.length;
    for(let e=1;e<=o.max&&left;e++){
      const px=o.start+(e-1)*o.gain;
      for(const id of l){
        if(when[id])continue;const s=S[id];
        if(o.gr[s.g]+(s.a?1:0)>e)continue;               // grado raggiunto; con maestro serve un live in piu
        if(s.r.some(r=>set.has(r)&&!when[r]))continue;
        if(spent+s.p>px)break;                            // risparmia per la prossima del percorso
        spent+=s.p;when[id]=e;left--;
      }
    }
    return {when,end:left?null:Math.max(1,...Object.values(when)),spent};
  }

  const GN = ["Grado 1 (Mozzo, Scout, Novizio, Iniziato)", "Grado 2 (Marinaio, Confratello…)", "Grado 3 (Mastro Marinaio, Veterano…)", "Grado 4 (Corsaro, Veterano di Compagnia…)"];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = (x) => String(x).replace(".", ",");
  const TYPE = { "Ciurma e Servitori": "ciurma", "Adeptus Mechanicus": "admech", "Aeldari": "aeldari", "Filibuztieri": "filibuztieri", "Guardia del Corvo": "guardia" };
  const LIVES = 12, START = 10;

  function render(box, data, ab) {
    ab.forEach((s) => { if (data.S[s.id]) data.S[s.id].d = s.d; });
    const { S, C } = data, $ = (i) => box.querySelector("#cr-" + i);
    const cost = (l) => l.reduce((a, i) => a + S[i].p, 0);
    const dot = (id) => `<i class="cr-dot" style="background:var(--r${S[id].g})"></i>`;
    let open = C.findIndex((c) => c.n === "Medico"), sel = C[open].core[0];
    box.classList.add("cr");
    box.innerHTML = `<h2>La campagna</h2>
      <div class="cr-ctl">
        <label for="cr-gain">PX per live<select id="cr-gain"><option value="2">2</option><option value="2.5">2,5 (media)</option><option value="3">3</option></select></label>
        ${[4, 7, 10].map((v, i) => `<label for="cr-g${i + 1}">Grado ${i + 2} dal live<input id="cr-g${i + 1}" type="number" min="1" max="12" value="${v}"></label>`).join("")}
      </div>
      <div class="cr-lives" id="cr-lives"></div>
      <div class="cr-leg">${GN.map((n, g) => `<span><i class="cr-dot" style="background:var(--r${g})"></i>${n}</span>`).join("")}</div>
      <p class="cr-small">Il numero grande è il totale di PX spendibili prima di quel live. Le promozioni le decidono i Master: una all'anno è un'ipotesi, cambiala qui sopra. Le abilità con maestro arrivano almeno un live dopo il grado, perché vanno prima imparate in gioco.</p>
      <h2>Le carriere</h2>
      <div class="cr-ctl"><label for="cr-sort">Ordina per<select id="cr-sort"><option value="f">Fazione</option><option value="c">Costo</option></select></label></div>
      <div><div class="cr-hd"><span>Carriera</span><span>PX per grado</span><span class="n">Costo</span><span class="n">Finita al live</span><span class="n">PX liberi al live 12</span><span class="n">Costo esteso</span></div>
      <div id="cr-list"></div></div>
      <p class="cr-small">Il costo copre le abilità centrali e i loro prerequisiti. Il costo esteso aggiunge il corredo: armature, punti ferita, Disciplina e abilità affini. Apri una carriera per leggere cosa fa ogni abilità e per comporre il tuo percorso.</p>
      <div class="bd" id="cr-bd"></div>`;

    function opt() {
      const v = (i) => Math.max(1, Math.min(LIVES, +$(i).value || 1)), a = v("g1"), b = Math.max(a, v("g2"));
      return { start: START, gain: +$("gain").value, gr: [1, a, b, Math.max(b, v("g3"))], max: LIVES };
    }
    function info(id) {
      const el = $("info"); if (!el || !S[id]) return;
      const s = S[id], on = C[open].core.includes(id);
      el.innerHTML = `<h3>${esc(s.n)}</h3><p class="m">${s.p} PX · grado ${s.g + 1}${s.a ? " · serve un maestro" : ""}</p><p>${esc(s.d || "Descrizione non disponibile.")}</p>${s.r.length ? `<p><i>Richiede:</i> ${s.r.map((r) => esc(S[r].n)).join(", ")}</p>` : ""}<button data-t="${id}">${on ? "Togli dal percorso" : "Aggiungi al percorso"}</button>`;
    }
    const nameBtn = (id, extra) => `<button class="cr-s" data-s="${id}" aria-pressed="${id === sel}">${dot(id)}<span>${esc(S[id].n)}${extra}</span></button>`;

    function detail(c, r, o) {
      const l = c.core.map((id, k) => ({ id, k })).sort((a, b) => (r.when[a.id] || 99) - (r.when[b.id] || 99) || S[a.id].g - S[b.id].g || a.k - b.k);
      let sum = 0;
      return `<div class="cr-det"><div><table><tr><th>Abilità</th><th>Costo</th><th class="o">Totale speso</th><th>Dal live</th><th class="o">PX a quel live</th><th></th></tr>${l.map(({ id }) => {
        const s = S[id], e = r.when[id]; sum += s.p;
        return `<tr><td>${nameBtn(id, s.a ? ' <span class="cr-tag">con maestro</span>' : "")}</td><td class="k">${s.p}</td><td class="k o">${sum}</td><td class="k">${e || "oltre 12"}</td><td class="k o">${e ? fmt(START + (e - 1) * o.gain) : ""}</td><td><button class="cr-t" data-t="${id}" aria-label="Togli ${esc(s.n)}" title="Togli dal percorso">−</button></td></tr>`;
      }).join("")}</table>${c.ext.length ? `<h3>Aggiungi al percorso</h3><div class="cr-add">${c.ext.map((id) => `<span>${nameBtn(id, ` ${S[id].p} PX`)}<button class="cr-t" data-t="${id}" aria-label="Aggiungi ${esc(S[id].n)}" title="Aggiungi al percorso">+</button></span>`).join("")}</div>` : ""}<button class="cr-go" data-go="1">Apri nel builder</button></div><aside class="cr-info" id="cr-info" aria-label="Cosa fa l'abilità"></aside></div>`;
    }
    function draw() {
      const o = opt();
      $("lives").innerHTML = Array.from({ length: LIVES }, (_, k) => `<div style="background:var(--r${o.gr.filter((x) => x <= k + 1).length - 1})">live ${k + 1}<b>${fmt(START + k * o.gain)}</b></div>`).join("");
      const cs = C.map((c) => cost(c.core)).sort((a, b) => a - b), med = (cs[(cs.length - 1) >> 1] + cs[cs.length >> 1]) / 2, mx = Math.max(30, cs[cs.length - 1]);
      const byCost = $("sort").value === "c", idx = C.map((_, i) => i);
      if (byCost) idx.sort((a, b) => cost(C[a].core) - cost(C[b].core));
      let h = "", last = "";
      for (const i of idx) {
        const c = C[i], k = cost(c.core), r = simulate(c.core, S, o), t = k < med * .75 ? "corta" : k > med * 1.25 ? "lunga" : "";
        if (!byCost && c.r !== last) { last = c.r; h += `<div class="cr-fac">${last}</div>`; }
        h += `<button class="cr-row" data-i="${i}" aria-expanded="${i === open}"><span>${esc(c.n)}${t ? ` <span class="cr-tag x">${t}</span>` : ""}</span><span class="cr-bar">${[0, 1, 2, 3].map((g) => { const p = cost(c.core.filter((x) => S[x].g === g)); return p ? `<span title="Grado ${g + 1}: ${p} PX" style="width:${p / mx * 100}%;background:var(--r${g})">${p}</span>` : ""; }).join("")}</span><span class="n" data-u=" PX">${k}</span><span class="n" data-b="live ">${r.end || "oltre 12"}</span><span class="n o">${fmt(START + (LIVES - 1) * o.gain - k)}</span><span class="n o">${k + cost(c.ext)}</span></button>`;
        if (i === open) h += detail(c, r, o);
      }
      $("list").innerHTML = h;
      info(sel);
    }
    const list = $("list");
    list.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const c = C[open], d = b.dataset;
      if (d.go) { builder.open(TYPE[c.r], c.core); return; }
      if (d.i) {
        const i = +d.i; open = open === i ? -1 : i; sel = open < 0 ? null : C[i].core[0] || C[i].ext[0];
        draw(); const row = list.querySelector(`[data-i="${i}"]`); row.focus({ preventScroll: true });
        const top = row.getBoundingClientRect().top; if (top < 80) window.scrollBy(0, top - 90);
      } else if (d.s) {
        sel = d.s; list.querySelectorAll("[data-s]").forEach((x) => x.setAttribute("aria-pressed", x.dataset.s === sel)); info(sel);
      } else if (d.t) {
        const add = (id) => { if (!c.ext.includes(id)) return; S[id].r.forEach(add); c.ext = c.ext.filter((x) => x !== id); c.core.push(id); };
        const rm = (id) => { if (!c.core.includes(id)) return; c.core = c.core.filter((x) => x !== id); c.ext.push(id); c.core.filter((x) => S[x].r.includes(id)).forEach(rm); };
        (c.core.includes(d.t) ? rm : add)(d.t); sel = d.t; draw();
        const f = list.querySelector(`[data-s="${sel}"]`); if (f) f.focus({ preventScroll: true });
      }
    });
    // passando sopra (o con Tab) si legge l'abilità; uscendo torna quella scelta
    const peek = (e) => { const b = e.target.closest("[data-s]"); if (b) info(b.dataset.s); };
    list.addEventListener("mouseover", peek);
    list.addEventListener("focusin", peek);
    list.addEventListener("mouseout", (e) => { const b = e.target.closest("[data-s]"); if (b && !b.contains(e.relatedTarget)) info(sel); });
    ["gain", "g1", "g2", "g3", "sort"].forEach((i) => { $(i).onchange = () => { draw(); builder.draw(); }; });
    draw();
    const builder = F43KBuilder.render($("bd"), ab, { opt, simulate });
  }

  async function mount(container) {
    container.innerHTML = `<section class="section"><div class="wrap">
      <div class="section-head"><h1 class="plaque">Carriere</h1><p>Quanti PX costa ogni carriera, quando si prendono le sue abilità e cosa fanno. In fondo puoi progettare il tuo PG.</p></div>
      <div id="cr-box"><div class="loading"><span class="cog" aria-hidden="true"></span>Consultazione del registro…</div></div>
    </div></section>`;
    const box = container.querySelector("#cr-box");
    try {
      const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u + " " + r.status); return r.json(); };
      const [data, ab] = await Promise.all([get("data/carriere.json?v=1"), get("data/abilita.json?v=1")]);
      const t = document.querySelector(".top"); if (t) document.documentElement.style.setProperty("--top-h", t.offsetHeight + "px");
      if (box.isConnected) render(box, data, ab);
    } catch (e) { console.error(e); box.innerHTML = '<div class="loading">Impossibile caricare le carriere. Riprova più tardi.</div>'; }
  }
  window.F43KCarriere = { mount, render };
})();
