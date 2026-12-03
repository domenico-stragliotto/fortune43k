# Sito 43K · Il volo della Fortune

Sito statico (HTML/CSS/JS, nessuna build). Si pubblica così com'è su GitHub Pages, Netlify, Cloudflare Pages o qualsiasi hosting.

## Sezioni
- **Home**: presentazione, accesso rapido, ultime voci, "Perché giocare".
- **Il Live**: info campagna, segreteria, Manifesto / Creazione PG / Ma come ti vesti.
- **Regolamento**: Regolamento Generico (+ stampabile) e Codex di fazione, con copertina, versione, pagine e dimensione; "Leggi" e "Scarica".
- **Ambientazione**: i PDF AMB. di ogni fazione.
- **Voci**: una scheda per atto (Atto Zero, Uno, Due… scoperti in automatico), con ricerca nel testo e filtro Ciurma/Astartes/Generica; ogni voce si legge in pagina, in stile manuale.
- **Simboli**: stendardo e simbolo della casata Vortent.
- **Abilità**: l'albero delle abilità navigabile (stesso funzionamento della cartella `abilita`, con la grafica del sito). Una scheda per fazione (`#/abilita/ciurma`, `#/abilita/guardia`, …), colonne per grado, linee dei prerequisiti, dettaglio su pagina di manuale. I dati sono in `data/abilita.json`: è lo stesso `data.json` della cartella `abilita`. Quando escono nuovi Codex, rigenera quel file e copialo qui. Non viene letto da Drive, perché le abilità vanno estratte dai PDF.
- **Carriere**: costo in PX e tappe di ogni carriera (`#/carriere`). I percorsi sono in `data/carriere.json`, generato da `carriere/genera_carriere.py`; le descrizioni vengono da `data/abilita.json`. In fondo c'è il builder del PG (`js/builder.js`), con le regole di accesso di ogni tipo di personaggio.

## Contenuti dinamici da Google Drive
Il sito legge direttamente la cartella Drive: quando caricate una nuova voce in "Voci Atto due", o create "Voci Atto Tre", compare sul sito senza ripubblicarlo (cache di 10 minuti nel browser).

Come si smistano i file (modificabile in `config.js` → `RULES`):
- sottocartelle `Voci Atto <X>` → voci (Google Docs **o** .docx), ordinate per numero iniziale del nome;
- cartella `REGOLAMENTO` o PDF "Codex …" → Regolamento (`Stampabile` nel percorso = versione stampabile);
- cartella `Ambientazione` o PDF "AMB. …" → Ambientazione;
- Manifesto, Creazione PG, "Ma come ti vesti" → Il Live;
- immagini → Simboli.

Nome consigliato per le voci: `NN Voce <Tipo> <data>` (es. `15 Voce Ciurma 30m05 475M41`). Se la data manca dal nome, viene presa dalle prime righe del testo.

### Attivare la modalità Drive (una volta sola)
1. La cartella deve essere condivisa **"Chiunque abbia il link – Visualizzatore"** (anche le sottocartelle, di norma ereditano).
2. Vai su https://console.cloud.google.com → crea un progetto → *API e servizi* → *Libreria* → abilita **Google Drive API**.
3. *Credenziali* → *Crea credenziali* → **Chiave API**. Limitala: *Restrizioni API* = solo Google Drive API; *Restrizioni applicazione* = Referrer HTTP con il dominio del sito (es. `https://tuosito.github.io/*`) e `http://localhost:*` per le prove.
4. Incolla la chiave in `config.js` → `DRIVE_API_KEY`.

La chiave è visibile nel codice della pagina: è normale per le chiavi API pubbliche, e le restrizioni del punto 3 impediscono che venga usata altrove. Può leggere solo file già pubblici.

Senza chiave (o se Drive non risponde) il sito usa l'archivio `data/snapshot.json`.

## Aggiornare l'archivio locale (modalità senza chiave)
Da `E:\43k`, dopo aver scaricato la cartella Drive:

```
pip install mammoth pymupdf
python sito/tools/build_snapshot.py "Fortune43k_ Pubblico" --covers
```

`--covers` rigenera le copertine in `assets/covers/`. Sono nominate senza versione (`Codex Aeldari 1.3.pdf` → `codex-aeldari.jpg`), così una nuova versione del codex usa la stessa copertina. Per un PDF che non ha una copertina locale, il sito usa la miniatura della prima pagina generata da Drive.

In modalità archivio i link ai PDF puntano alla cartella locale: per pubblicare online senza chiave usa `--pdf-base <url>` con l'indirizzo dove ospitate i PDF.

## Anteprima locale
```
python -m http.server 8767
```
da `E:\43k`, poi apri http://localhost:8767/sito/

## Grafica
Ripresa dai manuali: copertina del Regolamento (cornice CODEX, logo 43K), marmo e targhe in pietra delle pagine interne, illustrazione della ciurma, simbolo Vortent (usato come sigillo dorato). Font: Oswald (titoli dei Codex), Cinzel, EB Garamond, Share Tech Mono.
