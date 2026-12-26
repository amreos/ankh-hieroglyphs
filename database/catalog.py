"""Maintain one ANKH catalog and export the offline files without user data."""
from pathlib import Path
from contextlib import closing
import argparse
import json
import os
import re
import sqlite3
import tempfile
import unicodedata

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
ASSETS = ROOT / "assets"
DB = HERE / "ankh.sqlite3"
KEYS = {"words": "id", "examples": "id", "signs": "glyph"}


def dump(item):
    return json.dumps(item, ensure_ascii=False, separators=(",", ":"))


def read_js(name):
    script = (ASSETS / (name + ".js")).read_text(encoding="utf8").strip()
    return json.loads(script.split("=", 1)[1].rstrip(";"))


def atomic(path, data):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as temp:
        temp.write(data)
        temp.flush()
        os.fsync(temp.fileno())
    os.replace(temp.name, path)


def normalize(value):
    t = unicodedata.normalize('NFC', str(value)).lower()
    t = re.sub(r"[\u064b-\u065f\u0670ـ]", "", t)
    return re.sub("[أإآٱ]", "ا", t).replace("ة","ه").replace("ى","ي").replace("Ꜥ","ꜥ").strip()


def connect(path=DB):
    db = sqlite3.connect(Path(path).resolve().as_uri()+"?mode=rw", uri=True, timeout=15)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    db.create_function("norm", 1, normalize)
    if db.execute("PRAGMA application_id").fetchone()[0] != 1095649992:
        db.close()
        raise ValueError("Invalid ANKH file")
    return db


def initialize(path=DB):
    """One-time migration, never overwrite an edited database."""
    with path.open("xb"):
        pass
    try:
        words, signs, examples = (read_js(k) for k in ("lex","atlas","corpus"))
        known = {w[0] for w in words}
        with closing(sqlite3.connect(path)) as db, db:
            db.executescript((HERE / "schema.sql").read_text(encoding="utf8"))
            db.executemany("INSERT INTO credits VALUES(?,?)",
                           [(f.name, f.read_text(encoding='utf8')) for f in
                            [ROOT/"DATA-LICENSE.txt", ASSETS/"notices.txt", ROOT/"data"/"CC-BY-SA-4.0.txt"]])
            db.executemany("INSERT INTO words VALUES(?,?,?,?,?,?,?,?,?,?)",
                           (w+[i] for i,w in enumerate(words)))
            db.executemany("INSERT INTO signs VALUES(?,?,?,?,?,?,?)",
                           (g+[i] for i,g in enumerate(signs)))
            db.executemany("INSERT INTO examples VALUES(?,?,?,?,?,?,?,?)",
                           (s[:4]+s[5:]+[i] for i,s in enumerate(examples)))
            db.executemany("INSERT INTO tokens VALUES(?,?,?,?)",
                           ((s[0],i,k,k if k in known else None)
                            for s in examples for i,k in enumerate(s[4])))
    except Exception:
        path.unlink(missing_ok=True)
        raise


def stats(db):
    return {"version":db.execute("SELECT coalesce(max(revision),0)+1 FROM revisions").fetchone()[0],
            "tables":{r["kind"]:dict(r) for r in db.execute("SELECT * FROM coverage")},
            "unlinked":db.execute("SELECT count(*) FROM missing_lemmas").fetchone()[0]}


def snapshot(db):
    """Reconstruct the original order, including token references outside this subset."""
    words = [list(r)[:-1] for r in db.execute("SELECT * FROM words ORDER BY position")]
    signs = [list(r)[:-1] for r in db.execute("SELECT * FROM signs ORDER BY position")]
    tokens = {}
    for key, wid in db.execute("SELECT example_id,source_id FROM tokens ORDER BY example_id,position"):
        tokens.setdefault(key, []).append(wid)
    examples = [list(r[:4])+[tokens[r[0]]]+list(r[4:-1])
                for r in db.execute("SELECT * FROM examples ORDER BY position")]
    return {"lex":words,"atlas":signs,"corpus":examples}


def change(db, kind, key, value, source, expected):
    if kind not in KEYS or not isinstance(key, str):
        raise ValueError("مفتاح غير صالح")
    value, source = (unicodedata.normalize("NFC", t.strip()) for t in (value, source))
    if not (2 <= len(source) <= 300) or len(value)> (360 if kind=="examples" else 120):
        raise ValueError("راجع طول الترجمة واكتب المرجع")
    if re.search(r"[\x00-\x1f<>\u202a-\u202e\u2066-\u2069]", value+source):
        raise ValueError("استخدم نصًا عاديًا بلا أكواد أو فواصل أسطر")
    if value and not re.search(r"[\u0621-\u064a]", value):
        raise ValueError("أدخل المعنى بالعربية")
    col = KEYS[kind]
    with db:
        db.execute("BEGIN IMMEDIATE")
        row = db.execute(f"SELECT arabic,position FROM {kind} WHERE {col}=?", (key,)).fetchone()
        if row is None or row["arabic"] != expected:
            raise ValueError("تغيّرت البطاقة، افتحها من جديد")
        if kind == "examples" and row["position"] < 10:
            raise ValueError("الشواهد الصوتية تتطلب مراجعة المقطع مع المعنى")
        if value == expected:
            raise ValueError("لم يتغيّر المعنى")
        db.execute(f"UPDATE {kind} SET arabic=? WHERE {col}=?", (value,key))
        db.execute("INSERT INTO revisions(kind,record_id,before_text,after_text,source_note) VALUES(?,?,?,?,?)",
                   (kind,key,expected,value,source))
    return stats(db)


def export(db, output):
    with db:
        db.execute("BEGIN")
        rows, report = snapshot(db), stats(db)
    for name, data in rows.items():
        raw = "const "+name+"=[\n"+",\n".join(map(dump,data))+"\n];\n"
        atomic(output/(name+".js"), raw.encode())
    repo=(output/'upstream.txt').read_text(encoding='utf8').strip()
    if repo and not re.fullmatch('[A-Za-z0-9-]{1,39}/[A-Za-z0-9_-]{1,100}',repo):
        raise ValueError("Invalid GitHub repository")
    cfg={"version":report["version"],"repo":repo}
    atomic(output/"channel.js", ("const BUILT_IN="+dump(cfg)+";\n").encode())
    return report


def verify(db):
    assert db.execute("PRAGMA integrity_check").fetchone()[0]=="ok"
    assert db.execute("PRAGMA foreign_key_check").fetchone() is None
    for k,data in snapshot(db).items():
        assert data==read_js(k), "Export required for "+k
    return stats(db)


def release(db):
    """Cumulative dictionary corrections, with no internal edit log or user fields."""
    with db:
        db.execute('BEGIN')
        version=stats(db)['version']
        corrections=[list(r) for r in db.execute("""
          SELECT r.kind,r.record_id,r.after_text
            FROM revisions r JOIN (
              SELECT max(revision) last FROM revisions GROUP BY kind,record_id
            ) m ON r.revision=m.last ORDER BY r.revision""")]
    return {"format":"ankh-ar-1","base":"tla-2024-2018-v18-u17","version":version,
            "license":"CC BY-SA 4.0 / Unicode-3.0 (see ANKH credits)",
            "changes":corrections}



if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["init","export","verify","stats","release"])
    parser.add_argument("--db",type=Path,default=DB)
    parser.add_argument("--output",type=Path,default=ASSETS)
    args=parser.parse_args()
    if args.action=="init":
        initialize(args.db)
    with closing(connect(args.db)) as db:
        if args.action=="release":
            payload=release(db)
            atomic(ROOT/"updates"/"arabic.json",(dump(payload)+"\n").encode())
            report=stats(db)
        elif args.action=="export":
            report = export(db,args.output)
        elif args.action in ("init","verify"):
            report = verify(db)
        else:
            report = stats(db)
        print(dump(report))

