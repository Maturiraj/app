import http.cookiejar
from concurrent.futures import ThreadPoolExecutor
import re
import tempfile
import threading
import unittest
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from http.server import ThreadingHTTPServer
from demo import build, handler


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def client(cookies=True):
    handlers = [NoRedirect()]
    if cookies:
        handlers.append(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    return urllib.request.build_opener(*handlers)


class Sessions(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.build_context = build()
        cls.binary = cls.build_context.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.build_context.__exit__(None, None, None)

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.db = Path(self.temp.name) / 'sessions.db'
        self.start()

    def start(self):
        self.server = ThreadingHTTPServer(('127.0.0.1', 0), handler(self.binary, self.db))
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.url = 'http://127.0.0.1:' + str(self.server.server_port)

    def stop(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join()

    def tearDown(self):
        self.stop()
        self.temp.cleanup()

    def request(self, browser, path='/', data=None):
        body = urllib.parse.urlencode(data).encode() if data is not None else None
        try:
            response = browser.open(self.url + path, data=body, timeout=5)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            return response.status, response.headers, response.read().decode()

    def revision(self, browser):
        status, _, page = self.request(browser)
        self.assertEqual(status, 200)
        match = re.search(r'name=["\']revision["\'][^>]*value=["\']([^"\']+)', page)
        self.assertIsNotNone(match)
        return match.group(1)

    def test_isolation_and_restart(self):
        a, b = client(), client()
        ra, rb = self.revision(a), self.revision(b)
        status, headers, _ = self.request(a, '/draft', {'revision': ra, 'q0': 'B'})
        self.assertEqual((status, headers['Location']), (303, '/'))
        self.assertEqual(self.revision(b), rb)
        self.assertEqual(self.request(a, '/draft', {'revision': ra, 'q0': 'B'})[0], 409)
        self.stop()
        self.start()
        self.assertIn('value="B" checked', self.request(a)[2])
        self.assertNotIn(' checked', self.request(b)[2])
        self.assertEqual(self.request(b, '/', {'revision': self.revision(a)})[0], 409)
        ra = self.revision(a)
        status, headers, _ = self.request(a, '/', {'revision': ra, 'q0': 'B', 'q1': 'C'})
        self.assertEqual((status, headers['Location']), (303, '/result'))
        self.assertIn('2 od 5 bodova', self.request(a, '/result')[2])
        self.assertEqual(self.request(b, '/result')[0], 404)
        self.assertNotIn(' checked', self.request(a)[2])
        self.assertEqual(self.request(a, '/', {'revision': ra, 'q0': 'B'})[0], 409)
        self.stop()
        self.start()
        self.assertIn('2 od 5 bodova', self.request(a, '/result')[2])
        self.assertEqual(self.revision(b), rb)

    def test_concurrent_submit(self):
        a = client()
        rev = self.revision(a)
        def submit(_):
            return self.request(a, '/', {'revision': rev, 'q0': 'B'})[0]
        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sorted(pool.map(submit, range(2))), [303, 409])
        self.assertIn('Prethodni pokušaji: 1', self.request(a)[2])

    def test_invalid_requests(self):
        a = client()
        rev = self.revision(a)
        self.assertEqual(self.request(client(False), '/', {'revision': rev, 'q0': 'B'})[0], 403)
        for data in ({'revision': rev, 'q0': 'Z'}, {'revision': rev, 'q5': 'A'},
                     {'revision': rev, 'score': '5'}, {'q0': 'B'}):
            self.assertEqual(self.request(a, '/', data)[0], 400)


if __name__ == '__main__':
    unittest.main()
