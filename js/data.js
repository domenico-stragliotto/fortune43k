/* Sorgente dati: Google Drive (API key, cartella pubblica) oppure data/snapshot.json.
   Entrambe producono lo stesso elenco "files" (name, path[], mimeType, ...),
   poi classify() lo trasforma nella struttura usata dalle pagine. */
(function () {
  const CFG = window.SITE_CONFIG || {};
  const API = "https://www.googleapis.com/drive/v3/files";
  const MIME = {
    folder: "application/vnd.google-apps.folder",
    gdoc: "application/vnd.google-apps.document",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    pdf: "application/pdf"
  };

  /* ---------- cache (solo comodità: se lo storage manca, si va avanti) ---------- */
  const cache = {
    get(k) {
      try {
        const raw = localStorage.getItem("f43k:" + k);
        if (!raw) return null;
        const v = JSON.parse(raw);
        return v;
      } catch (e) { return null; }
    },
    set(k, v) {
      try { localStorage.setItem("f43k:" + k, JSON.stringify(v)); } catch (e) { /* quota o privato */ }
    }
  };

  /* ---------- Drive ---------- */
  async function driveList(folderId) {
    const out = [];
    let pageToken = "";
    do {
      const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
      const fields = encodeURIComponent("nextPageToken,files(id,name,mimeType,size,modifiedTime,webViewLink,thumbnailLink)");
      const url = `${API}?q=${q}&fields=${fields}&pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true&key=${CFG.DRIVE_API_KEY}` +
        (pageToken ? `&pageToken=${pageToken}` : "");
      const r = await fetch(url);
      if (!r.ok) throw new Error("Drive " + r.status);
      const j = await r.json();
      out.push(...(j.files || []));
      pageToken = j.nextPageToken || "";
    } while (pageToken);
    return out;
  }

  async function driveTree(rootId) {
    const files = [];
    async function walk(id, path) {
      const items = await driveList(id);
      const subs = [];
      for (const it of items) {
        if (it.mimeType === MIME.folder) subs.push(walk(it.id, path.concat(it.name)));
        else files.push({
          id: it.id, name: it.name, path, mimeType: it.mimeType,
          size: it.size ? +it.size : null, modifiedTime: it.modifiedTime,
          href: `https://drive.google.com/file/d/${it.id}/view`,
          // un Google Doc non si scarica "così com'è": si esporta in PDF
          download: it.mimeType === MIME.gdoc
            ? `https://docs.google.com/document/d/${it.id}/export?format=pdf`
            : `https://drive.google.com/uc?export=download&id=${it.id}`,
          // miniatura della prima pagina generata da Drive, in risoluzione più alta
          thumb: it.thumbnailLink ? it.thumbnailLink.replace(/=s\d+$/, "=s800") : null,
          drive: true
        });
      }
      await Promise.all(subs);
    }
    await walk(rootId, []);
    return files;
  }

  let mammothP = null;
  function loadMammoth() {
    if (window.mammoth) return Promise.resolve(window.mammoth);
    if (!mammothP) mammothP = new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js";
      s.onload = () => res(window.mammoth);
      s.onerror = () => rej(new Error("mammoth"));
      document.head.appendChild(s);
    });
    return mammothP;
  }

  async function driveDocHtml(file) {
    const key = "doc:" + file.id + ":" + file.modifiedTime;
    const hit = cache.get(key);
    if (hit) return hit;
    let html;
    if (file.mimeType === MIME.gdoc) {
      const r = await fetch(`${API}/${file.id}/export?mimeType=text/html&key=${CFG.DRIVE_API_KEY}`);
      if (!r.ok) throw new Error("export " + r.status);
      html = await r.text();
    } else {
      const r = await fetch(`${API}/${file.id}?alt=media&supportsAllDrives=true&key=${CFG.DRIVE_API_KEY}`);
      if (!r.ok) throw new Error("download " + r.status);
      const buf = await r.arrayBuffer();
      const m = await loadMammoth();
      html = (await m.convertToHtml({ arrayBuffer: buf })).value;
    }
    html = sanitize(html);
    cache.set(key, html);
    return html;
  }

  /* ---------- pulizia HTML (Google Docs export / mammoth) ---------- */
  const KEEP = new Set(["P", "H1", "H2", "H3", "H4", "UL", "OL", "LI", "EM", "I", "STRONG", "B", "BR", "BLOCKQUOTE", "HR", "TABLE", "TBODY", "TR", "TD", "TH", "IMG", "A"]);
  function sanitize(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const out = document.createElement("div");
    function clean(node, parent) {
      for (const ch of Array.from(node.childNodes)) {
        if (ch.nodeType === 3) { parent.appendChild(document.createTextNode(ch.textContent)); continue; }
        if (ch.nodeType !== 1) continue;
        const tag = ch.tagName;
        if (tag === "STYLE" || tag === "SCRIPT" || tag === "META" || tag === "TITLE") continue;
        let target = parent;
        if (KEEP.has(tag)) {
          let t = tag === "I" ? "EM" : tag === "B" ? "STRONG" : tag;
          const el = document.createElement(t);
          if (t === "IMG") {
            const src = ch.getAttribute("src") || "";
            if (/^(https:|data:image\/)/.test(src)) { el.src = src; el.alt = ch.getAttribute("alt") || ""; el.loading = "lazy"; parent.appendChild(el); }
            continue;
          }
          if (t === "A") {
            let href = ch.getAttribute("href") || "";
            const m = href.match(/[?&]q=([^&]+)/); // link riscritti da Google
            if (/google\.com\/url/.test(href) && m) href = decodeURIComponent(m[1]);
            if (/^https?:/.test(href)) { el.href = href; el.target = "_blank"; el.rel = "noopener"; }
          }
          parent.appendChild(el);
          target = el;
        } else if (tag === "SPAN") {
          const st = (ch.getAttribute("style") || "").replace(/\s/g, "");
          const it = /font-style:italic/.test(st), bd = /font-weight:(bold|[6-9]00)/.test(st);
          if (it || bd) {
            let el = document.createElement(it ? "EM" : "STRONG");
            if (it && bd) { const inner = document.createElement("STRONG"); el.appendChild(inner); parent.appendChild(el); target = inner; }
            else { parent.appendChild(el); target = el; }
          }
        }
        clean(ch, target);
      }
    }
    clean(doc.body, out);
    // via paragrafi vuoti in testa/coda
    const isEmpty = (el) => el && /^(P|H\d)$/.test(el.tagName) && !el.textContent.replace(/ /g, "").trim() && !el.querySelector("img");
    while (isEmpty(out.firstElementChild)) out.firstElementChild.remove();
    while (isEmpty(out.lastElementChild)) out.lastElementChild.remove();
    return out.innerHTML;
  }

  /* ---------- classificazione ---------- */
  const NUM_IT = { zero: 0, uno: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9, dieci: 10, prologo: -1, epilogo: 99 };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const stripExt = (n) => n.replace(/\.(pdf|docx?|jpe?g|png|webp)$/i, "");

  const DATE_RE = /\b(\d{1,2}m\d{2}\s*\d{3}\.?M\d{2}|\d{3}\.?M\d{2})\b/;

  // Un file può contenere più voci: "17_18 Voci ..." o "17/18 Voci ...".
  // Diventa una voce per numero; il testo si divide sulle righe-data che aprono ogni voce.
  function parseVoci(file, actKey) {
    const base = stripExt(file.name).replace(/_+$/, "").replace(/\s+/g, " ").trim();
    const m = base.match(/^(\d+)((?:\s*[_\-/–+&]\s*\d+)*)\s*(.*)$/);
    const nums = m ? [m[1]].concat((m[2].match(/\d+/g) || [])) : [""];
    const v = parseVoce(file, actKey, m ? m[3] : base, nums[0]);
    if (nums.length < 2) {
      if (file.html != null) enrich(v, file.html);
      return [v];
    }
    const tags = v.tag.split("/").map((t) => t.trim()).filter(Boolean);
    const parts = nums.map((n, i) => Object.assign({}, v, {
      id: actKey + "-" + n, num: n, part: i, parts: nums.length,
      tag: tags.length === nums.length ? tags[i] : v.tag,
      title: tags.length === nums.length ? "Voce " + tags[i] : v.title,
      date: ""
    }));
    if (file.html != null) {
      const split = splitParts(file.html, nums.length);
      parts.forEach((p, i) => enrich(p, split[i]));
    }
    return parts;
  }

  // Divide l'HTML in n parti, ognuna aperta da un paragrafo breve con la data in-gioco.
  function splitParts(html, n) {
    const div = document.createElement("div");
    div.innerHTML = html;
    const kids = Array.from(div.children);
    const starts = [];
    kids.forEach((el, i) => {
      const t = el.textContent.replace(/\s+/g, " ").trim();
      if (t.length && t.length < 40 && DATE_RE.test(t)) {
        // salta date consecutive (es. "Voce" + data) dentro la stessa intestazione
        if (!starts.length || i - starts[starts.length - 1] > 3) starts.push(i);
      }
    });
    if (starts.length < n) return Array(n).fill(html); // separazione non riconosciuta: testo intero
    starts[0] = 0;
    const cuts = starts.slice(0, n).concat(kids.length);
    return cuts.slice(0, n).map((s, i) => kids.slice(s, cuts[i + 1]).map((el) => el.outerHTML).join(""));
  }

  function parseVoce(file, actKey, restIn, num) {
    const base = stripExt(file.name).replace(/_+$/, "").replace(/\s+/g, " ").trim();
    let rest = restIn.replace(/_+$/, "").trim();
    const dateM = rest.match(/\b(\d{1,2}m\d{2}\s*\d{3}M\d{2}|\d{3}M\d{2})\b/);
    const date = dateM ? dateM[1].replace(/\s+/, " ") : "";
    let label = rest.replace(dateM ? dateM[0] : "", "").replace(/\bAtto\s+\w+\b/i, "").replace(/\s+/g, " ").trim();
    // "Voce Ciurma Voce Ciurma" -> "Voce Ciurma"
    label = label.replace(/^(.+?)\s+\1$/i, "$1");
    const tagM = label.match(/voc[ei]\s+(.+)$/i);
    const capAll = (s) => s.replace(/_/g, "/").split(/([\s/]+)/).map((w) => (/^[\s/]+$/.test(w) ? w : cap(w))).join("");
    const tag = tagM ? capAll(tagM[1]) : "";
    const v = {
      id: actKey + "-" + (slug(num) || slug(base)),
      file, num, date, tag,
      title: label ? capAll(label) : "Voce",
      excerpt: "",
      modified: file.modifiedTime
    };
    return v;
  }

  // Dal testo della voce: data in-gioco (se il nome file non l'aveva) ed estratto.
  function enrich(v, html) {
    const div = document.createElement("div");
    div.innerHTML = html;
    const paras = Array.from(div.querySelectorAll("p")).map((p) => p.textContent.replace(/\s+/g, " ").trim()).filter(Boolean);
    if (!v.date) {
      for (const t of paras.slice(0, 4)) {
        const m = t.length < 60 && t.match(DATE_RE);
        if (m) { v.date = m[1]; break; }
      }
      // data in testa al primo paragrafo, senza andare a capo ("28m06 826M44 Mentre la ciurma...")
      const m0 = !v.date && paras[0] && paras[0].match(new RegExp("^" + DATE_RE.source));
      if (m0) v.date = m0[1];
    }
    v.excerpt = (paras.find((t) => t.length > 50) || paras[0] || "").replace(new RegExp("^" + DATE_RE.source + "\\s*"), "");
    v.text = div.textContent.toLowerCase();
  }

  function prettyTitle(name) {
    let t = stripExt(name).replace(/_+/g, " ").replace(/\s+/g, " ").trim();
    t = t.replace(/^AMB\.?\s+/i, "");
    return t;
  }

  function classify(files, source) {
    const R = CFG.RULES;
    const acts = {};
    const docs = [];
    const images = [];
    for (const f of files) {
      const folder = f.path[0] || "";
      const actM = f.path.map((p) => p.match(R.voci)).find(Boolean);
      const isDoc = f.mimeType === MIME.gdoc || f.mimeType === MIME.docx;
      if (actM && isDoc) {
        const word = actM[1].trim().toLowerCase();
        const order = word in NUM_IT ? NUM_IT[word] : (parseInt(word, 10) || 50);
        const key = slug(word);
        acts[key] = acts[key] || { key, label: "Atto " + cap(word), order, voci: [] };
        acts[key].voci.push(...parseVoci(f, key));
        continue;
      }
      if (/^image\//.test(f.mimeType)) {
        images.push({ file: f, title: prettyTitle(f.name), href: f.drive ? `https://drive.google.com/thumbnail?id=${f.id}&sz=w1600` : f.href });
        continue;
      }
      if (f.mimeType !== MIME.pdf && !isDoc) continue;
      const hay = f.path.join("/") + "/" + f.name;
      let section = "altro";
      if (R.ambientazione.test(folder) || R.ambientazione.test(f.name)) section = "ambientazione";
      else if (R.regolamento.test(folder) || R.regolamento.test(f.name)) section = "regolamento";
      else if (R.guida.test(f.name)) section = "guida";
      docs.push({
        file: f, section,
        title: prettyTitle(f.name),
        printable: R.stampabili.test(hay),
        // copertine locali: prima il nome esatto, poi lo stesso nome senza versione
        // (così "Codex Aeldari 1.4" riusa la copertina di "Codex Aeldari 1.3"), poi la miniatura di Drive
        cover: "assets/covers/" + slug(stripExt(f.name).replace(/\s*\b\d+(\.\d+)+\b/g, "")) + ".jpg",
        coverAlt: "assets/covers/" + slug(stripExt(f.name)) + ".jpg",
        thumb: f.thumb || null
      });
    }
    const actList = Object.values(acts).sort((a, b) => a.order - b.order);
    for (const a of actList) a.voci.sort((x, y) => (parseFloat(x.num) || 0) - (parseFloat(y.num) || 0) || x.file.name.localeCompare(y.file.name) || (x.part || 0) - (y.part || 0));
    docs.sort((a, b) => a.title.localeCompare(b.title, "it"));
    return { source, acts: actList, docs, images };
  }

  /* ---------- API pubblica ---------- */
  let current = null;
  async function loadSnapshot() {
    const r = await fetch("data/snapshot.json", { cache: "no-cache" });
    if (!r.ok) throw new Error("snapshot " + r.status);
    const j = await r.json();
    // Online i PDF della copia locale (link "../...") non esistono: rimanda alla cartella Drive.
    if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && CFG.DRIVE_FOLDER_URL) {
      for (const f of j.files) if (/^\.\.\//.test(f.href || "") && !/^image\//.test(f.mimeType)) { f.href = CFG.DRIVE_FOLDER_URL; f.drive = true; }
    }
    const data = classify(j.files, "snapshot");
    data.generated = j.generated;
    return data;
  }

  async function load() {
    if (current) return current;
    if (CFG.DRIVE_API_KEY && CFG.ROOT_FOLDER_ID) {
      const ck = cache.get("tree:" + CFG.ROOT_FOLDER_ID);
      const fresh = ck && Date.now() - ck.t < (CFG.CACHE_MINUTES || 10) * 60000;
      try {
        const files = fresh ? ck.files : await driveTree(CFG.ROOT_FOLDER_ID);
        if (!fresh) cache.set("tree:" + CFG.ROOT_FOLDER_ID, { t: Date.now(), files });
        current = classify(files, "drive");
        current.generated = new Date(fresh ? ck.t : Date.now()).toISOString();
        return current;
      } catch (e) {
        console.warn("Drive non raggiungibile, uso l'archivio locale:", e);
        if (ck) { current = classify(ck.files, "drive"); current.generated = new Date(ck.t).toISOString(); current.stale = true; return current; }
      }
    }
    current = await loadSnapshot();
    return current;
  }

  async function voceHtml(voce) {
    const f = voce.file;
    let html = f.html != null ? sanitize(f.html) : await driveDocHtml(f);
    if (voce.parts > 1) html = splitParts(html, voce.parts)[voce.part];
    if (!voce.excerpt) enrich(voce, html);
    return html;
  }

  window.F43K = { load, voceHtml, slug };
})();
