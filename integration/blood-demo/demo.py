"""Loopback-only test harness for the synthetic Blood exam."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from contextlib import contextmanager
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


def render(binary, method, data=b''):
    raw = subprocess.check_output([binary], input=data, timeout=5,
                                  env={'REQUEST_METHOD':method})
    headers, body = raw.split(b'\r\n\r\n',1)
    return (400 if headers.startswith(b'Status: 400') else 200), body


def handler(binary):
    class Demo(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path != '/':
                return self.send_error(404)
            data = b''
            if self.command == 'POST':
                try:
                    size = int(self.headers.get('Content-Length', '0'))
                except ValueError:
                    return self.send_error(400)
                if not 0 <= size <= 256:
                    return self.send_error(413)
                data = self.rfile.read(size)
                if not data.isascii() or len(data)!=size:
                    return self.send_error(400)
            status, body = render(binary, self.command, data)
            self.send_response(status)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        do_POST = do_GET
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
    args = parser.parse_args()
    with build() as binary:
        test(binary)
        if args.serve:
            print('http://127.0.0.1:8085/')
            with ThreadingHTTPServer(('127.0.0.1',8085), handler(binary)) as server:
                server.serve_forever()
