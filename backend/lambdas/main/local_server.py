#!/usr/bin/env python3
"""Local HTTP server that wraps lambda_function for frontend development."""

from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
import json
import sys

from lambda_function import lambda_handler

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 3001


class LambdaHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        print(f"[{self.log_date_time_string()}] {fmt % args}")

    def _send_cors(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type,Authorization')

    def do_OPTIONS(self):
        self.send_response(200)
        self._send_cors()
        self.end_headers()

    def _invoke(self, method):
        length = int(self.headers.get('Content-Length', 0))
        raw_body = self.rfile.read(length).decode('utf-8') if length else None

        parsed = urlparse(self.path)
        query = parse_qs(parsed.query)
        query_params = {k: v[0] for k, v in query.items()} if query else {}

        event = {
            'httpMethod': method,
            'path': parsed.path,
            'body': raw_body,
            'queryStringParameters': query_params,
            'headers': {k: v for k, v in self.headers.items()},
            'requestContext': {},
        }

        result = lambda_handler(event, {})
        status = result.get('statusCode', 500)
        body = result.get('body', '{}')
        headers = result.get('headers', {})

        self.send_response(status)
        for key, value in headers.items():
            if key.lower() not in ('content-length', 'transfer-encoding'):
                self.send_header(key, value)
        self._send_cors()
        self.end_headers()

        if isinstance(body, str):
            self.wfile.write(body.encode('utf-8'))
        else:
            self.wfile.write(json.dumps(body).encode('utf-8'))

    def do_GET(self):
        self._invoke('GET')

    def do_POST(self):
        self._invoke('POST')

    def do_PUT(self):
        self._invoke('PUT')

    def do_DELETE(self):
        self._invoke('DELETE')


def main():
    server = HTTPServer(('127.0.0.1', PORT), LambdaHandler)
    print(f'Backend running at http://127.0.0.1:{PORT}')
    print('Press Ctrl+C to stop.')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\nStopped.')
        server.server_close()


if __name__ == '__main__':
    main()
