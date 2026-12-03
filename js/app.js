(function () {
  const CFG = window.SITE_CONFIG || {};
  const main = document.getElementById("main");
  let DATA = null;
  const voceFilter = { q: "", tag: "" };

  /* ---------- utilità ---------- */
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtSize = (b) => (b == null ? "" : b > 1048576 ? (b / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(b / 1024)) + " KB");
  const fmtDate = (iso) => { try { return new Date(iso).toLocaleDateString("it-IT", { day: "2-digit", month: "short", year: "numeric" }); } catch (e) { return ""; } };
  const tagClass = (t) => /ciurma/i.test(t) ? "ciurma" : /astartes/i.test(t) ? "astartes" : "generica";
  const tagHtml = (t) => t ? `<span class="tag ${tagClass(t)}">${esc(t)}</span>` : "";
  const version = (t) => (t.match(/\b(\d+\.\d+)\b/) || [])[1] || "";
  const noVersion = (t) => t.replace(/\s*\b\d+\.\d+\b/, "").trim();

  const ICONS = {
    live: '<svg class="ico" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M24 4 30 18 44 20 33 30 36 44 24 37 12 44 15 30 4 20 18 18Z"/><circle cx="24" cy="25" r="5"/></svg>',
    regolamento: '<svg class="ico" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M10 6h22l6 6v30H10Z"/><path d="M32 6v6h6M16 18h16M16 24h16M16 30h10"/><path d="M28 34l4 4 6-8"/></svg>',
    ambientazione: '<svg class="ico" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="24" cy="24" r="17"/><ellipse cx="24" cy="24" rx="7" ry="17"/><path d="M7 24h34M10 15h28M10 33h28"/></svg>',
    voci: '<svg class="ico" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M24 30v12M16 42h16"/><rect x="18" y="6" width="12" height="22" rx="6"/><path d="M11 20a13 13 0 0 0 26 0"/></svg>',
    abilita: '<svg class="ico" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="18" y="4" width="12" height="9"/><rect x="4" y="35" width="12" height="9"/><rect x="18" y="35" width="12" height="9"/><rect x="32" y="35" width="12" height="9"/><path d="M24 13v11M10 35V24h28v11M24 24v11"/></svg>',
    carriere: '<svg class="ico" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 42h9V31h9V20h9V9h9"/><path d="M36 4l6 5-6 5"/></svg>',
    simboli: '<svg class="ico" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M24 4l5 15h15l-12 9 5 16-13-10-13 10 5-16L4 19h15Z"/></svg>'
  };

  function setActive(r) {
    document.querySelectorAll(".nav a").forEach((a) => a.classList.toggle("on", a.dataset.r === r));
  }

  function plaque(text, wide) { return `<h1 class="plaque${wide ? " wide" : ""}">${esc(text)}</h1>`; }

  function staleNotice() {
    return DATA.stale ? `<p class="notice">Google Drive non risponde: stai vedendo la copia salvata del ${fmtDate(DATA.generated)}.</p>` : "";
  }

  /* ---------- schede documento ---------- */
  function docLinks(d) {
    const f = d.file;
    const view = f.href;
    const dl = f.download || f.href;
    const dlAttr = f.drive ? "" : ` download="${esc(f.name)}"`;
    return `<a class="btn sm" href="${esc(view)}" target="_blank" rel="noopener">Leggi</a>` +
      `<a class="btn sm iron" href="${esc(dl)}"${dlAttr}${f.drive ? ' target="_blank" rel="noopener"' : ""}>Scarica</a>`;
  }
  function docCard(d) {
    const f = d.file, v = version(d.title);
    const info = [v ? `v${v}` : "", f.pages ? f.pages + " pag." : "", fmtSize(f.size), f.modifiedTime ? fmtDate(f.modifiedTime) : ""].filter(Boolean);
    return `<article class="doc">
      <a class="cv" href="${esc(f.href)}" target="_blank" rel="noopener" aria-label="Apri ${esc(d.title)}">
        <img src="${esc(d.cover)}" alt="" loading="lazy" data-next="${esc([d.coverAlt, d.thumb].filter((x) => x && x !== d.cover).join(" "))}" onerror="window.__cvErr(this)">
        <span class="fallback" hidden>${esc(noVersion(d.title))}</span>
      </a>
      <div class="meta">
        <h3>${esc(noVersion(d.title))}</h3>
        <div class="info">${info.map((x) => `<span>${esc(x)}</span>`).join("")}${d.printable ? '<span class="badge">Stampabile</span>' : ""}</div>
        <div class="acts">${docLinks(d)}</div>
      </div>
    </article>`;
  }
  window.__cvErr = function (img) {
    const rest = (img.getAttribute("data-next") || "").split(" ").filter(Boolean);
    if (rest.length) { img.setAttribute("data-next", rest.slice(1).join(" ")); img.src = rest[0]; return; }
    img.remove();
    const fb = img.parentNode && img.parentNode.querySelector(".fallback");
    if (fb) fb.hidden = false;
  };

  /* ---------- pagine ---------- */
  function allVoci() { return DATA.acts.flatMap((a) => a.voci.map((v) => ({ v, a }))); }

  function home() {
    setActive("home");
    const nVoci = allVoci().length;
    const nCodex = DATA.docs.filter((d) => d.section === "regolamento" && !d.printable).length;
    const lastAct = DATA.acts[DATA.acts.length - 1];
    const latest = lastAct ? lastAct.voci.slice(-3).reverse().map((v) => ({ v, a: lastAct })) : [];
    // se l'ultimo atto ha poche voci, completa con l'atto precedente
    if (latest.length < 3 && DATA.acts.length > 1) {
      const prev = DATA.acts[DATA.acts.length - 2];
      latest.push(...prev.voci.slice(-(3 - latest.length)).reverse().map((v) => ({ v, a: prev })));
    }
    main.innerHTML = `
    <section class="hero">
      <div class="hero-grid">
        <div>
          <div class="kicker">++ Campagna 43K Live · Casata Vortent ++</div>
          <h1><span>43K</span>Il volo della Fortune</h1>
          <p class="lead">A bordo della <em>Fortune</em>, la nave dei Mercanti Corsari della casata Vortent, si incrociano le storie della ciurma corsara e degli Astartes della <em>Guardia del Corvo</em>, giunti con la <em>Shadowblade</em>, ora gravemente in avaria. Un open world cupo e oscurantista, dove si sopravvive, si commercia e, forse, si prospera.</p>
          <div class="hero-cta">
            <a class="btn" href="#/voci">Leggi le voci</a>
            <a class="btn iron" href="#/regolamento">Regolamento e Codex</a>
          </div>
          <div class="stats">
            <div><b>${DATA.acts.length}</b>Atti</div>
            <div><b>${nVoci}</b>Voci pubblicate</div>
            <div><b>${nCodex}</b>Codex e regolamenti</div>
          </div>
        </div>
        <div class="codex-frame"><span class="tab">CODEX</span><img src="assets/hero-art.jpg" alt="Illustrazione della copertina del Regolamento Generico con il logo 43K Il volo della Fortune"></div>
      </div>
    </section>

    <section class="section"><div class="wrap">
      ${staleNotice()}
      <div class="cards">
        ${navcard("live", "Il Live", "Manifesto, creazione del PG, costumi e contatti.")}
        ${navcard("ambientazione", "Ambientazione", "Ciurma corsara, Astartes, Mechanicus, Aeldari, Filibuztieri.")}
        ${navcard("regolamento", "Regolamento", "Regolamento generico e codex di fazione da scaricare.")}
        ${navcard("abilita", "Abilità", "L'albero delle abilità di ogni fazione, grado per grado.")}
        ${navcard("carriere", "Carriere", "Quanti PX costa ogni carriera e quando si completa.")}
        ${navcard("simboli", "Simboli", "Lo stendardo e il simbolo della casata Vortent.")}
        ${navcard("voci", "Voci", "Le trasmissioni pubblicate, atto per atto.")}
      </div>
    </div></section>

    ${latest.length ? `<section class="section" style="padding-top:0"><div class="wrap">
      <div class="section-head">${plaque("Ultime voci")}<p>Le trasmissioni più recenti intercettate a bordo della Fortune.</p></div>
      <div class="latest">${latest.map(({ v, a }) => `
        <a class="panel" href="#/voce/${a.key}/${v.id}">
          <div class="kicker">${esc(a.label)} · ${esc(v.num)}</div>
          <div>${tagHtml(v.tag)}<span class="mono vdate" style="font-size:13px;color:var(--muted)">${esc(v.date)}</span></div>
          <p class="ex" data-voce="${a.key}/${v.id}">…</p>
        </a>`).join("")}
      </div>
      <p style="text-align:center;margin-top:24px"><a class="btn ghost" href="#/voci">Tutte le voci</a></p>
    </div></section>` : ""}

    <section class="section" style="padding-top:0"><div class="wrap">
      <div class="section-head">${plaque("Perché giocare questa campagna?", true)}</div>
      <div class="manifesto">
        <ul>
          <li>Una <b>ciurma di Mercanti Corsari</b>: personaggi eterogenei, liberi dalla disciplina militare, pronti a tuffarsi nella lore di WH40K.</li>
          <li>Un <b>open world</b>: i personaggi scelgono cosa fare, con chi e a quali condizioni trattare con i PNG.</li>
          <li><b>Nuove razze giocabili</b>: Orki Filibuztieri e Aeldari Outcast nella ciurma; i Servitori mortali al seguito degli Astartes.</li>
          <li>Un capitolo Astartes giocabile: la <b>Guardia del Corvo</b>.</li>
          <li>Componente <b>gestionale</b> di risorse e rotte commerciali, trame politiche, investigative e combattimenti.</li>
          <li>PX uguali per tutti, legati alle giornate di gioco: chi entra a campagna avviata non resta indietro.</li>
        </ul>
        <div>
          <blockquote>«Puoi essere il migliore in quello che vuoi, giovanotto, ma se la tua ciurma non si trova il culo con le mani, non combinerai mai un cazzo.»<cite>— Andreast Kroghint Vortent, detto Il Saggio</cite></blockquote>
          <div class="art-strip"><img src="assets/ciurma-art.jpg" alt="Illustrazione della ciurma di un Mercante Corsaro" loading="lazy"></div>
        </div>
      </div>
    </div></section>`;
    fillExcerpts();
  }
  function navcard(r, title, txt) {
    return `<a class="panel navcard" href="#/${r}">${ICONS[r]}<h3>${esc(title)}</h3><p>${esc(txt)}</p><span class="go">Accedi ›</span></a>`;
  }
  async function fillExcerpts() {
    for (const p of main.querySelectorAll("[data-voce]")) {
      const [ak, vid] = p.dataset.voce.split("/");
      const found = findVoce(ak, vid);
      if (!found) continue;
      try {
        if (!found.v.excerpt) await F43K.voceHtml(found.v);
        p.textContent = found.v.excerpt || found.v.title;
        const d = p.parentNode.querySelector(".vdate");
        if (d && !d.textContent) d.textContent = found.v.date;
      } catch (e) { p.textContent = found.v.title; }
    }
  }

  function docsPage(section) {
    setActive(section);
    const docs = DATA.docs.filter((d) => d.section === section);
    if (section === "regolamento") {
      const main_ = docs.find((d) => /regolamento generico/i.test(d.title) && !d.printable);
      const print = docs.filter((d) => d.printable);
      const codex = docs.filter((d) => d !== main_ && !d.printable);
      main.innerHTML = `<section class="section"><div class="wrap">
        <div class="section-head">${plaque("Regolamento")}<p>Il regolamento generico vale per tutti i personaggi; ogni fazione ha poi il suo Codex con abilità, carriere e regole dedicate. I file sono grandi: aprili online o scaricali per averli in tasca durante l'evento.</p></div>
        ${staleNotice()}
        ${main_ ? `<div class="feature">
          ${docCard(main_)}
          <div>
            <div class="kicker">Documento base · v${esc(version(main_.title) || "—")}</div>
            <h2>${esc(noVersion(main_.title))}</h2>
            <p>Zone e tempi di gioco, cartellini, combattimento, armi, punti ferita e fuga, segreteria e iscrizioni. Da leggere prima del primo evento.</p>
            <div class="hero-cta">${docLinks(main_)}${print.map((p) => `<a class="btn ghost" href="${esc(p.file.download || p.file.href)}"${p.file.drive ? ' target="_blank" rel="noopener"' : ` download="${esc(p.file.name)}"`}>Versione stampabile</a>`).join("")}</div>
          </div>
        </div>` : ""}
        <div class="subhead">Codex di fazione</div>
        <div class="docs">${codex.map(docCard).join("") || '<p class="empty">Nessun codex trovato.</p>'}</div>
      </div></section>`;
      return;
    }
    const intro = {
      ambientazione: ["Ambientazione", "Chi sono la ciurma corsara, i Mercanti Corsari, la Guardia del Corvo e i suoi Servitori, l'Adeptus Mechanicus, gli Aeldari e i Filibuztieri. Leggi quella della tua fazione, e magari anche quelle degli altri."],
      altro: ["Altri documenti", ""]
    }[section];
    main.innerHTML = `<section class="section"><div class="wrap">
      <div class="section-head">${plaque(intro[0])}<p>${esc(intro[1])}</p></div>
      ${staleNotice()}
      <div class="docs">${docs.map(docCard).join("") || '<p class="empty">Nessun documento.</p>'}</div>
    </div></section>`;
  }

  function live() {
    setActive("live");
    const docs = DATA.docs.filter((d) => d.section === "guida" || d.section === "altro");
    const mail = CFG.CONTACT_EMAIL;
    main.innerHTML = `<section class="section"><div class="wrap">
      <div class="section-head">${plaque("Il Live")}<p>Tutto quello che serve per salire a bordo della Fortune: lo spirito della campagna, come creare il personaggio e come vestirlo.</p></div>
      ${staleNotice()}
      <div class="info-grid">
        <div class="panel"><div class="kicker">La campagna</div><h3>Quattro anni, tre live l'anno</h3><p>Durata stimata di quattro anni, con un minimo di tre eventi all'anno. Le location cambiano in base a dove si trovano i PG in gioco.</p></div>
        <div class="panel"><div class="kicker">Lo stile</div><h3>Low power, alta tensione</h3><p>Un macro filone PvE affiancato da trame autoconclusive e PvP concorrenziale. Scelte morali difficili, e personaggi che possono morire.</p></div>
        <div class="panel"><div class="kicker">Segreteria</div><h3>Contatti</h3><p>Per creare o modificare un personaggio, iscrizioni, missive e resoconti: <a href="mailto:${esc(mail)}">${esc(mail)}</a>. Fa fede solo la comunicazione via mail.</p></div>
      </div>
      <div class="subhead">Documenti per i giocatori</div>
      <div class="docs">${docs.map(docCard).join("") || '<p class="empty">Nessun documento.</p>'}</div>
    </div></section>`;
  }

  // Da Drive i testi arrivano uno per uno: li scarica in background (4 alla volta)
  // per mostrare data, anteprima e ricerca nel testo. Restano in cache nel browser.
  async function prefetch(voci, onDone) {
    if (!voci.length) return;
    const queue = voci.slice();
    let last = Date.now();
    async function worker() {
      while (queue.length) {
        const v = queue.shift();
        try { await F43K.voceHtml(v); } catch (e) { /* ignora: si riprova all'apertura */ }
        if (Date.now() - last > 600) { last = Date.now(); onDone(); }
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()]);
    onDone();
  }

  // "Voce Ciurma" con tag "Ciurma" è ridondante: mostra il titolo solo se dice qualcosa in più.
  function extraTitle(v) {
    const plain = v.title.replace(/^voc[ei]\s*/i, "").trim().toLowerCase();
    return plain && plain !== v.tag.toLowerCase() ? `<span class="tt">${esc(v.title)}</span>` : "";
  }

  function findVoce(ak, vid) {
    const a = DATA.acts.find((x) => x.key === ak);
    if (!a) return null;
    const i = a.voci.findIndex((v) => v.id === vid);
    return i < 0 ? null : { a, v: a.voci[i], i };
  }

  function voci(actKey) {
    setActive("voci");
    if (!DATA.acts.length) { main.innerHTML = `<section class="section"><div class="wrap">${plaque("Voci")}<p class="empty">Nessuna voce pubblicata.</p></div></section>`; return; }
    const act = DATA.acts.find((a) => a.key === actKey) || DATA.acts[DATA.acts.length - 1];
    const tags = Array.from(new Set(act.voci.map((v) => v.tag).filter(Boolean)));
    main.innerHTML = `<section class="section"><div class="wrap">
      <div class="section-head">${plaque("Voci")}<p>Le voci sono frammenti di storia che circolano tra la ciurma e il capitolo: racconti, ricordi e trasmissioni intercettate. Nuove voci compaiono qui appena vengono pubblicate.</p></div>
      ${staleNotice()}
      <nav class="acts-tabs" aria-label="Atti">${DATA.acts.map((a) => `<a href="#/voci/${a.key}" class="${a === act ? "on" : ""}">${esc(a.label)}<small>${a.voci.length}</small></a>`).join("")}</nav>
      <div class="toolbar">
        <label class="search"><span class="sr" hidden>Cerca</span><input type="search" placeholder="Cerca per titolo, data o testo…" value="${esc(voceFilter.q)}" aria-label="Cerca tra le voci"></label>
        <div class="filters">${tags.length > 1 ? ["", ...tags].map((t) => `<button class="chip${voceFilter.tag === t ? " on" : ""}" data-tag="${esc(t)}">${t ? esc(t) : "Tutte"}</button>`).join("") : ""}</div>
      </div>
      <ul class="log" id="log"></ul>
    </div></section>`;
    const list = main.querySelector("#log");
    function render() {
      const q = voceFilter.q.trim().toLowerCase();
      const rows = act.voci.filter((v) => (!voceFilter.tag || v.tag === voceFilter.tag) &&
        (!q || (v.title + " " + v.date + " " + v.num + " " + v.tag).toLowerCase().includes(q) || (v.text || "").includes(q)));
      list.innerHTML = rows.map((v) => `<li><a href="#/voce/${act.key}/${v.id}">
        <span class="n">${esc(v.num || "·")}</span>
        <span class="t"><b>${tagHtml(v.tag)}${extraTitle(v)}<span class="d">${esc(v.date)}</span></b><span>${esc(v.excerpt || v.file.name.replace(/\.(docx?|pdf)$/i, ""))}</span></span>
        </a></li>`).join("") || '<li class="empty">Nessuna voce corrisponde alla ricerca.</li>';
    }
    render();
    prefetch(act.voci.filter((v) => !v.excerpt), () => { if (main.contains(list)) render(); });
    const inp = main.querySelector(".search input");
    inp.addEventListener("input", () => { voceFilter.q = inp.value; render(); });
    main.querySelectorAll(".chip").forEach((b) => b.addEventListener("click", () => {
      voceFilter.tag = b.dataset.tag;
      main.querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c === b));
      render();
    }));
  }

  async function voce(ak, vid) {
    setActive("voci");
    const f = findVoce(ak, vid);
    if (!f) { main.innerHTML = `<div class="reader-wrap"><p class="empty">Voce non trovata. <a href="#/voci">Torna alle voci</a></p></div>`; return; }
    const { a, v, i } = f;
    const prev = a.voci[i - 1], next = a.voci[i + 1];
    main.innerHTML = `<div class="reader-wrap">
      <div class="crumbs"><a href="#/voci/${a.key}">Voci</a> › <a href="#/voci/${a.key}">${esc(a.label)}</a> › ${esc(v.num)}</div>
      <article class="page">
        <h1 class="plaque wide">${esc(v.title)}${v.num ? " · " + esc(v.num) : ""}</h1>
        <p class="transm">${esc(a.label)}${tagHtml(v.tag)}<span class="vd">${esc(v.date)}</span></p>
        <div class="prose"><div class="loading" style="min-height:120px;color:#5a4a3a"><span class="cog" aria-hidden="true"></span>Decodifica in corso…</div></div>
      </article>
      <nav class="pager">
        ${prev ? `<a class="btn iron" href="#/voce/${a.key}/${prev.id}">‹ ${esc(prev.num)} ${esc(prev.title)}</a>` : "<span></span>"}
        ${next ? `<a class="btn iron next" href="#/voce/${a.key}/${next.id}">${esc(next.num)} ${esc(next.title)} ›</a>` : ""}
      </nav>
      <p class="src-note">${v.file.drive ? `<a href="${esc(v.file.href)}" target="_blank" rel="noopener">Apri il documento originale su Drive ↗</a> · ` : ""}aggiornato il ${esc(fmtDate(v.modified))}</p>
    </div>`;
    const prose = main.querySelector(".prose");
    try {
      prose.innerHTML = await F43K.voceHtml(v);
      decorate(prose);
      const vd = main.querySelector(".transm .vd");
      if (vd && !vd.textContent) vd.textContent = v.date;
    } catch (e) {
      prose.innerHTML = `<p>Impossibile leggere questa voce in questo momento. ${v.file.drive ? `<a href="${esc(v.file.href)}" target="_blank" rel="noopener">Aprila su Drive</a>.` : ""}</p>`;
    }
  }
  // Le prime righe brevi (es. "Voce Atto Zero.", "07m03 482M41") diventano intestazione; capolettera sul primo paragrafo vero.
  function decorate(prose) {
    const ps = Array.from(prose.children);
    let k = 0;
    for (; k < Math.min(3, ps.length); k++) {
      const t = ps[k].textContent.trim();
      if (ps[k].tagName === "P" && t.length && t.length <= 40 && !/[«"“”»]/.test(t) && (/\d{3}M\d{2}/.test(t) || /^(voce|astartes|ciurma|generica|atto)/i.test(t))) ps[k].classList.add("head-line");
      else break;
    }
    const first = ps.slice(k).find((p) => p.tagName === "P" && p.textContent.trim().length > 0);
    if (first && /^[A-Za-zÀ-ÿ]/.test(first.textContent.trim())) first.classList.add("first");
  }

  function simboli() {
    setActive("simboli");
    main.innerHTML = `<section class="section"><div class="wrap">
      <div class="section-head">${plaque("Simboli")}<p>Lo stendardo della casata dei Mercanti Corsari Vortent e la sua versione semplificata, utile per toppe, bandiere e oggetti di scena.</p></div>
      ${staleNotice()}
      <div class="gallery">${DATA.images.map((im) => `<figure class="panel">
        <img src="${esc(im.href)}" alt="${esc(im.title)}" loading="lazy">
        <figcaption><span>${esc(im.title)}</span><a class="btn sm iron" href="${esc(im.file.download || im.href)}"${im.file.drive ? ' target="_blank" rel="noopener"' : ` download="${esc(im.file.name)}"`}>Scarica</a></figcaption>
      </figure>`).join("") || '<p class="empty">Nessuna immagine.</p>'}</div>
    </div></section>`;
  }

  /* ---------- router ---------- */
  async function route() {
    const parts = (location.hash.replace(/^#\/?/, "") || "").split("/").filter(Boolean).map(decodeURIComponent);
    document.querySelector(".nav").classList.remove("open");
    document.querySelector(".burger").setAttribute("aria-expanded", "false");
    if (!DATA) {
      try { DATA = await F43K.load(); }
      catch (e) { main.innerHTML = `<div class="loading">Impossibile caricare i contenuti. Riprova più tardi.</div>`; console.error(e); return; }
      footer();
    }
    const [p0, p1, p2] = parts;
    const titles = { live: "Il Live", regolamento: "Regolamento", ambientazione: "Ambientazione", voci: "Voci", voce: "Voce", simboli: "Simboli", abilita: "Albero delle abilità", carriere: "Carriere" };
    // cambiare fazione nell'albero non deve riportare la pagina in cima
    const sameSkills = p0 === "abilita" && main.querySelector(".skills");
    if (sameSkills) { await F43KAbilita.mount(main, p1, true); return; }
    document.title = (titles[p0] ? titles[p0] + " · " : "") + "43K · Il volo della Fortune";
    if (!p0) home();
    else if (p0 === "live") live();
    else if (p0 === "regolamento" || p0 === "ambientazione") docsPage(p0);
    else if (p0 === "voci") voci(p1);
    else if (p0 === "voce") await voce(p1, p2);
    else if (p0 === "simboli") simboli();
    else if (p0 === "carriere") { setActive("carriere"); await F43KCarriere.mount(main); }
    else if (p0 === "abilita") { setActive("abilita"); await F43KAbilita.mount(main, p1); return; }
    else home();
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }

  function footer() {
    const s = document.getElementById("src-status");
    s.textContent = DATA.source === "drive"
      ? `Contenuti letti da Google Drive${DATA.stale ? " (copia salvata)" : ""} · ${fmtDate(DATA.generated)}`
      : `Archivio aggiornato al ${fmtDate(DATA.generated)}`;
    const dl = document.getElementById("drive-link");
    if (CFG.DRIVE_FOLDER_URL) dl.href = CFG.DRIVE_FOLDER_URL; else dl.hidden = true;
    const ml = document.getElementById("mail-link");
    if (CFG.CONTACT_EMAIL) ml.href = "mailto:" + CFG.CONTACT_EMAIL; else ml.hidden = true;
  }

  document.querySelector(".burger").addEventListener("click", (e) => {
    const nav = document.querySelector(".nav");
    const open = nav.classList.toggle("open");
    e.currentTarget.setAttribute("aria-expanded", String(open));
  });
  window.addEventListener("hashchange", route);
  route();
})();
