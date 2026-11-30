/* =====================================================================
   CONFIGURAZIONE DEL SITO — 43K · Il volo della Fortune
   ---------------------------------------------------------------------
   Modalità DRIVE (dinamica): compila DRIVE_API_KEY e ROOT_FOLDER_ID.
   Il sito legge la cartella Drive a ogni visita: nuove voci, nuovi codex
   e nuovi atti compaiono da soli, senza ripubblicare il sito.
   Requisiti: la cartella deve essere condivisa "Chiunque abbia il link"
   e la chiave API deve avere abilitata la "Google Drive API".
   (vedi LEGGIMI.md per i passaggi)

   Modalità ARCHIVIO (statica): lascia DRIVE_API_KEY vuota. Il sito usa
   data/snapshot.json, generato con tools/build_snapshot.py dalla copia
   locale della cartella. Se Drive non risponde, il sito ripiega comunque
   sull'archivio.
   ===================================================================== */
window.SITE_CONFIG = {
  DRIVE_API_KEY: "AIzaSyDfqSAPLlg0Oh3tk6ZUZRNZtegoL-ISl_k",
  ROOT_FOLDER_ID: "1_bYWyeMcrQ4jo3m3xFUQfuVBlzAzJU1K",
  DRIVE_FOLDER_URL: "https://drive.google.com/drive/folders/1_bYWyeMcrQ4jo3m3xFUQfuVBlzAzJU1K",

  /* Come vengono smistate le cartelle/i file (confronto sul nome, maiuscole ignorate).
     L'ordine conta: vince la prima regola che corrisponde. */
  RULES: {
    voci: /^voci\s+atto\s+(.+)$/i,          // "Voci Atto Zero", "Voci Atto due", ...
    regolamento: /regolament|^codex\s/i,    // cartella REGOLAMENTO e PDF "Codex ..."
    ambientazione: /ambientazion|^amb\.?\s/i,
    stampabili: /stampabil/i,
    guida: /manifesto|creazione|vesti|guida|faq/i
  },

  /* Cache in browser dei contenuti letti da Drive (minuti). */
  CACHE_MINUTES: 10,

  CONTACT_EMAIL: "fortune43k@gmail.com"
};
