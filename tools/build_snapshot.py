"""
Genera sito/data/snapshot.json dalla copia locale della cartella Drive.

Uso (da E:\\43k):
    pip install mammoth pymupdf
    python sito/tools/build_snapshot.py "Fortune43k_ Pubblico"

Opzioni:
    --pdf-base URL   prefisso per i link ai PDF (default: percorso relativo
                     dal sito alla cartella locale, utile per l'anteprima).
    --covers         rigenera anche le copertine in sito/assets/covers/

Lo snapshot ha la stessa forma dell'elenco letto da Drive: il sito
classifica i file (regolamento, ambientazione, voci per atto...) allo
stesso modo in entrambe le modalità.
"""
import argparse, json, os, re, sys, datetime, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def docx_html(path):
    import mammoth
    with open(path, "rb") as fh:
        return mammoth.convert_to_html(fh).value


def pdf_pages(path, cover_dir=None):
    try:
        import fitz
    except ImportError:
        return None
    d = fitz.open(path)
    if cover_dir:
        pg = d[0]
        z = 360 / pg.rect.width
        pg.get_pixmap(matrix=fitz.Matrix(z, z)).save(
            # nome senza versione: "Codex Aeldari 1.3" -> codex-aeldari.jpg (vale anche per le versioni future)
            os.path.join(cover_dir, slug(re.sub(r"\s*\b\d+(\.\d+)+\b", "", os.path.splitext(os.path.basename(path))[0])) + ".jpg"), jpg_quality=78)
    return d.page_count


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("root")
    ap.add_argument("--pdf-base", default=None)
    ap.add_argument("--covers", action="store_true")
    a = ap.parse_args()

    root = os.path.abspath(a.root)
    cover_dir = os.path.join(SITE, "assets", "covers") if a.covers else None
    files = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames.sort()
        rel_dir = os.path.relpath(dirpath, root)
        folders = [] if rel_dir == "." else rel_dir.replace("\\", "/").split("/")
        for fn in sorted(filenames):
            full = os.path.join(dirpath, fn)
            ext = os.path.splitext(fn)[1].lower()
            st = os.stat(full)
            rel = "/".join(folders + [fn])
            if a.pdf_base:
                href = a.pdf_base.rstrip("/") + "/" + urllib.parse.quote(rel)
            else:
                href = urllib.parse.quote(os.path.relpath(full, SITE).replace("\\", "/"))
            entry = {
                "id": slug(rel),
                "name": fn,
                "path": folders,
                "size": st.st_size,
                "modifiedTime": datetime.datetime.utcfromtimestamp(st.st_mtime).isoformat() + "Z",
                "href": href,
            }
            if ext == ".docx":
                entry["mimeType"] = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                entry["html"] = docx_html(full)
            elif ext == ".pdf":
                entry["mimeType"] = "application/pdf"
                entry["pages"] = pdf_pages(full, cover_dir)
            elif ext in (".jpg", ".jpeg", ".png", ".webp"):
                entry["mimeType"] = "image/" + ("jpeg" if ext in (".jpg", ".jpeg") else ext[1:])
                # le immagini sono piccole: vengono copiate nel sito, così funzionano anche online
                import shutil
                img_dir = os.path.join(SITE, "assets", "simboli")
                os.makedirs(img_dir, exist_ok=True)
                shutil.copy2(full, os.path.join(img_dir, fn))
                entry["href"] = "assets/simboli/" + urllib.parse.quote(fn)
            else:
                continue
            files.append(entry)

    out = {
        "source": "snapshot",
        "generated": datetime.datetime.utcnow().replace(microsecond=0).isoformat() + "Z",
        "files": files,
    }
    os.makedirs(os.path.join(SITE, "data"), exist_ok=True)
    dest = os.path.join(SITE, "data", "snapshot.json")
    with open(dest, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False)
    print("Scritti %d file in %s" % (len(files), dest))


if __name__ == "__main__":
    main()
