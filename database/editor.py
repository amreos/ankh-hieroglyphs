"""Private, loopback-only ANKH catalog editor. Python 3 standard library."""
import argparse
from contextlib import closing
import io
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import secrets
import sqlite3
import tempfile
import threading
from urllib.parse import urlsplit, parse_qs
import webbrowser
from catalog import ASSETS, DB, HERE, KEYS, change, connect, dump, normalize, release, stats

FIELDS = {
    "words": "id, spelling, reading, category, reference, arabic, language",
    "examples": "cast(id as text), spelling, reading, 'شاهد', german, arabic, 'DE'",
    "signs": "glyph, glyph, gardiner, role, description||' '||reading, arabic, ''"
}
FIELDS_SEARCH = {
    "words": "id||' '||reading||' '||arabic||' '||reference||' '||spelling",
    "examples": "id||' '||reading||' '||arabic||' '||german||' '||spelling",
    "signs": "gardiner||' '||glyph||' '||reading||' '||description||' '||arabic"
}

def select(db, kind, term, scope, page):
    if kind=="missing":
        rows = db.execute("""SELECT source_id,occurrences FROM missing_lemmas
             WHERE instr(source_id,?) ORDER BY occurrences DESC,source_id LIMIT 31 OFFSET ?""",
             (term, page*30))
        return {"results":[[r[0],"",r[0],"مرجع خارجي","عدد المواضع "+str(r[1]),"",""] for r in rows]}
    if kind not in KEYS or scope not in ('all','translated','empty','modified'):
        raise ValueError("فلتر غير صالح")
    key=KEYS[kind]
    terms=[]
    params=[]
    if term:
        terms.append(f"instr(norm({FIELDS_SEARCH[kind]}),?)>0")
        params.append(normalize(term))
    if scope=='empty':
        terms.append("arabic=''")
    if scope=='translated':
        terms.append("arabic!=''")
    if scope=='modified':
        terms.append(f"{key} in (select record_id from revisions where kind=?)")
        params.append(kind)
    sql=f"SELECT {FIELDS[kind]} FROM {kind}"
    if terms:
        sql += " WHERE "+" AND ".join(terms)
    if term:
        k="gardiner" if kind=="signs" else "reading"
        sql+=f" ORDER BY CASE WHEN cast({key} AS text)=? THEN 0 WHEN norm({k})=? OR norm(arabic)=? THEN 1 ELSE 2 END,position"
        params += [term,normalize(term),normalize(term)]
    else:
        sql+=" ORDER BY position"
    sql+=" LIMIT 31 OFFSET ?"
    params.append(30*page)
    return {"results":[list(r) for r in db.execute(sql,params)]}


class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass

    def send_data(self, payload, content_type='application/json; charset=utf-8', status=200, file=None):
        if not isinstance(payload, bytes):
            payload = dump(payload).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type',content_type)
        self.send_header('Content-Length',str(len(payload)))
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Security-Policy',
            "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
        if file:
            self.send_header("Content-Disposition",'attachment; filename="'+file+'"')
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        self.handle_route(False)

    def do_POST(self):
        self.handle_route(True)

    def handle_route(self, write):
        target=urlsplit(self.path)
        host=self.server.local_host
        if (self.headers.get("Host")!=host or not target.path.startswith(self.server.prefix)
            or (write and (self.headers.get('Origin')!='http://'+host or
                           self.headers.get('Content-Type')!='application/json'))):
            return self.send_data({"error":"الرابط غير صالح"},status=403)
        route=target.path[len(self.server.prefix):]
        query={k:v[0] for k,v in parse_qs(target.query).items()}
        try:
            if write:
                if route!='change':
                    return self.send_data({},status=404)
                size=int(self.headers.get('Content-Length','0'))
                if size<1 or size>8192:
                    raise ValueError('حجم البيانات غير صالح')
                args=json.loads(self.rfile.read(size).decode('utf8'))
                if not isinstance(args,dict) or not all(isinstance(args.get(k),str) for k in ('kind','key','value','note','expected')):
                    raise ValueError('بيانات ناقصة')
                with closing(connect(self.server.path)) as db:
                    data=change(db,args['kind'],args['key'],args['value'],args['note'],args['expected'])
                    return self.send_data(data)
            resources={
                '':(HERE/'editor.html','text/html; charset=utf-8'),
                'editor.js':(HERE/'editor.js','text/javascript; charset=utf-8'),
                'glyph.ttf':(ASSETS/'NotoSansEgyptianHieroglyphs-Regular.ttf','font/ttf'),
                'body.ttf':(ASSETS/'NotoSansArabic-Regular.ttf','font/ttf'),
                'title.ttf':(ASSETS/'NotoKufiArabic-Bold.ttf','font/ttf')
            }
            if route in resources:
                f,t=resources[route]
                return self.send_data(f.read_bytes(),t)
            with closing(connect(self.server.path)) as db:
                kind=query.get('type','words')
                key=query.get('key','')
                if route=='stats':
                    return self.send_data(stats(db))
                if route=='search':
                    return self.send_data(select(db,kind,query.get("q","").strip()[:120],
                            query.get("scope","all"),max(0,min(int(query.get("page",0)),2000))))
                if route=='info':
                    hist=[dict(r) for r in db.execute("""SELECT revision,before_text,after_text,source_note,modified
                        FROM revisions WHERE kind=? AND record_id=? ORDER BY revision DESC LIMIT 15""",(kind,key))]
                    refs=[]
                    if kind in ('words','missing'):
                        refs=[list(r) for r in db.execute("""SELECT id, reading, coalesce(nullif(arabic,''),german)
                            FROM examples WHERE id IN
                            (SELECT example_id FROM tokens WHERE source_id=?)
                            ORDER BY position LIMIT 5""",(key,))]
                    frozen=kind=='examples' and db.execute('SELECT 1 FROM examples WHERE id=? AND position<10',(key,)).fetchone() is not None
                    return self.send_data({"changes":hist,"refs":refs,"locked":frozen or kind=='missing'})
                if route=='export':
                    data=release(db)
                    return self.send_data(data,file='ANKH_ar_v'+str(data['version'])+'.json')
                if route=='backup':
                    with tempfile.TemporaryDirectory() as tmp:
                        dest=Path(tmp)/'copy.sqlite3'
                        with closing(sqlite3.connect(dest)) as target_db:
                            db.backup(target_db)
                        return self.send_data(dest.read_bytes(),'application/octet-stream',file='ANKH_backup.sqlite3')
                return self.send_data({},status=404)
        except (OSError,sqlite3.Error,ValueError,KeyError) as e:
            return self.send_data({"error":str(e)},status=400)


def serve(path, auto=True):
    with closing(connect(path)) as db:
        print("ANKH", path.resolve(), "v"+str(stats(db)["version"]),flush=True)
    with ThreadingHTTPServer(("127.0.0.1",0),Handler) as httpd:
        httpd.path=path
        httpd.local_host="127.0.0.1:"+str(httpd.server_port)
        httpd.prefix="/"+secrets.token_urlsafe(24)+"/"
        url='http://'+httpd.local_host+httpd.prefix
        print(url,flush=True)
        print("Ctrl+C to close",flush=True)
        if auto:
            threading.Timer(.3,lambda:webbrowser.open(url)).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--db',type=Path,default=DB)
    parser.add_argument('--no-browser',action='store_true')
    a=parser.parse_args()
    serve(a.db, not a.no_browser)
