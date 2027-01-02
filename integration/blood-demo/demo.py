"""Loopback-only test harness for the synthetic Blood exam."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from contextlib import contextmanager
from contextlib import closing
from http.cookies import SimpleCookie, CookieError
from secrets import token_hex
import re
import sqlite3
import argparse
import subprocess
import shutil
import itertools

HERE = Path(__file__).resolve().parent
SCALE = HERE.parents[1] / 'lib/discere/blood/grade_scale.blood'


@contextmanager
def build():
    if not SCALE.exists():
        raise SystemExit('Prvo pokreni npm run sastavi u korijenu repozitorija.')
    with TemporaryDirectory() as work:
        for src in (HERE/'main.blood', HERE/'package.blood', SCALE):
            shutil.copy(src, work)
        binary = Path(work)/'demo'
        subprocess.run(['blood','build','--release','-o',binary], cwd=work, check=True)
        yield binary


def render(binary, method, data=b'', **context):
    raw = subprocess.check_output([binary], input=data, timeout=5,
                                  env={'REQUEST_METHOD':method, **context})
    headers, body = raw.split(b'\r\n\r\n',1)
    return (400 if headers.startswith(b'Status: 400') else 200), body


def handler(binary, db_path):
    with closing(sqlite3.connect(db_path)) as db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS sessions(
                id TEXT PRIMARY KEY, revision TEXT NOT NULL,
                draft TEXT NOT NULL DEFAULT '', saved INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS attempts(
                id INTEGER PRIMARY KEY, owner TEXT NOT NULL REFERENCES sessions(id),
                revision TEXT NOT NULL UNIQUE, answers TEXT NOT NULL,
                created TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE INDEX IF NOT EXISTS attempts_owner ON attempts(owner, id);
        """)

    class Demo(BaseHTTPRequestHandler):
        def parse_request(self):
            if not super().parse_request():
                return False
            port = self.server.server_port
            if self.headers.get('Host') not in (f'127.0.0.1:{port}', f'localhost:{port}'):
                self.send_error(403)
                return False
            return True

        def end_headers(self):
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Security-Policy',
                             "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'")
            super().end_headers()

        def session(self):
            cookie = SimpleCookie()
            try:
                cookie.load(self.headers.get('Cookie', ''))
            except CookieError:
                return None
            value = cookie.get('maturiraj_demo')
            if value and re.fullmatch('[a-f0-9]{64}', value.value):
                return value.value

        def do_GET(self):
            if self.path not in ('/', '/result'):
                return self.send_error(404)
            sid = self.session()
            fresh = False
            with closing(sqlite3.connect(db_path)) as db, db:
                db.execute('BEGIN IMMEDIATE' if self.path == '/' else 'BEGIN')
                row = db.execute('SELECT revision,draft,saved FROM sessions WHERE id=?', (sid,)).fetchone()
                if self.path == '/result':
                    last = db.execute('SELECT answers FROM attempts WHERE owner=? ORDER BY id DESC LIMIT 1',
                                      (sid,)).fetchone()
                    if not last:
                        return self.send_error(404)
                else:
                    if not row:
                        fresh = True
                        sid = token_hex(32)
                        row = (token_hex(32), '', 0)
                        db.execute('INSERT INTO sessions(id,revision) VALUES(?,?)', (sid,row[0]))
                    count, = db.execute('SELECT count(*) FROM attempts WHERE owner=?', (sid,)).fetchone()
            if self.path == '/result':
                status, body = render(binary, 'POST', last[0].encode())
            else:
                status, body = render(binary, 'GET', REVISION=row[0], DRAFT=row[1],
                                      SAVED=str(row[2]), ATTEMPTS=str(count))
            self.send_response(status)
            if fresh:
                self.send_header('Set-Cookie', f'maturiraj_demo={sid}; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800')
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_POST(self):
            if self.path not in ('/', '/draft'):
                return self.send_error(404)
            sid = self.session()
            if not sid:
                return self.send_error(403)
            try:
                size = int(self.headers.get('Content-Length', '0'))
            except ValueError:
                return self.send_error(400)
            if not 0 <= size <= 256:
                return self.send_error(413)
            data = self.rfile.read(size)
            if len(data) != size or not data.isascii():
                return self.send_error(400)
            fields = data.decode().split('&')
            tokens = [x[9:] for x in fields if x.startswith('revision=')]
            if len(tokens) != 1 or not re.fullmatch('[a-f0-9]{64}', tokens[0]):
                return self.send_error(400)
            fields.remove('revision=' + tokens[0])
            answers = '&'.join(fields)
            if any(not field for field in fields) or render(binary, 'POST', answers.encode())[0] != 200:
                return self.send_error(400)
            draft = self.path == '/draft'
            with closing(sqlite3.connect(db_path)) as db, db:
                changed = db.execute(
                    'UPDATE sessions SET revision=?,draft=?,saved=? WHERE id=? AND revision=?',
                    (token_hex(32), answers if draft else '', int(draft), sid, tokens[0]))
                if changed.rowcount != 1:
                    db.rollback()
                    return self.send_error(409, 'Stari obrazac. Osvjezi stranicu.')
                if not draft:
                    db.execute('INSERT INTO attempts(owner,revision,answers) VALUES(?,?,?)',
                               (sid, tokens[0], answers))
            self.send_response(303)
            self.send_header('Location', '/' if draft else '/result')
            self.send_header('Content-Length', '0')
            self.end_headers()

    return Demo


def test(binary):
    status, page = render(binary,'GET')
    if status != 200 or page.count(b'type="radio"') != 20 or b'BCADC' in page:
        raise ValueError('Prikaz ispita')
    for mask in itertools.product([False, True], repeat=5):
        body = '&'.join(f'q{i}={k}' for i,k in enumerate('BCADC') if mask[i])
        status, page = render(binary, 'POST', body.encode())
        points = sum(mask)
        grade = [1,1,2,3,4,5][points]
        if status != 200 or f'{points} od 5 bodova · {points*20} % · Ocjena {grade}'.encode() not in page:
            raise ValueError(mask)
    for data in (b'q0=B&q0=B',b'q0=Z',b'q5=C',b'q0=B&bad',b'score=5'):
        if render(binary,'POST',data)[0] != 400:
            raise ValueError(data)
    print('Blood demo OK')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--serve', action='store_true')
    parser.add_argument('--db', type=Path, default=Path.home()/'.maturiraj-demo'/'exam.sqlite3')
    args = parser.parse_args()
    with build() as binary:
        test(binary)
        if args.serve:
            args.db.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
            print('http://127.0.0.1:8085/')
            with ThreadingHTTPServer(('127.0.0.1',8085), handler(binary, args.db)) as server:
                server.serve_forever()
