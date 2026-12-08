"""Gera public/app.html a partir de src/app.html (o mesmo código do artifact do Claude)."""
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent
app = (root / "src/app.html").read_text(encoding="utf-8")
head = ('<!doctype html><html lang="pt-PT"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
        '<meta name="robots" content="noindex"><link rel="icon" href="data:,">'
        '<script src="/adapter.js"></script></head><body>')
(root / "public/app.html").write_text(head + app + "</body></html>", encoding="utf-8")
(root / "public/adapter.js").write_text((root / "web/adapter.js").read_text(encoding="utf-8"), encoding="utf-8")
(root / "public/membro.html").write_text((root / "src/membro.html").read_text(encoding="utf-8"), encoding="utf-8")
import shutil
shutil.copytree(root/"web/logos",root/"public/logos",dirs_exist_ok=True)
(root/"public/docs").mkdir(exist_ok=True)
shutil.copytree(root/"web/docs",root/"public/docs",dirs_exist_ok=True)
(root/"public/votar.html").write_text((root/"src/votar.html").read_text(encoding="utf-8"),encoding="utf-8")
print("public/app.html", len(head) + len(app))

# Acompanhamento das startups (/startup para as equipas, /coordenador/startups para o coordenador)
for n in ("startup.html","startups.html"):
    (root/"public"/n).write_text((root/"src"/n).read_text(encoding="utf-8"),encoding="utf-8")
for n in ("st-core.js","st-tabs.js","st.css"):
    (root/"public"/n).write_text((root/"web"/n).read_text(encoding="utf-8"),encoding="utf-8")
