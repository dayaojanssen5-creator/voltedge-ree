from http.server import BaseHTTPRequestHandler
import json
import math

class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        checks = [abs(0.5*4*5**2-50)<1e-9, abs(150/math.hypot(8,6)-15)<1e-9, abs(1/(4*math.pi**2*50**2*0.2)*1e6-50.6605918)<1e-5]
        body = json.dumps({'runtime':'python','passed':sum(checks),'total':len(checks),'ai_calls':0}).encode()
        self.send_response(200)
        self.send_header('Content-Type','application/json')
        self.end_headers()
        self.wfile.write(body)
