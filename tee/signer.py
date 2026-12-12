#!/usr/bin/env python3
"""AgentSeal TEE signer - runs inside a GCP Confidential VM (AMD SEV-SNP).

The Ed25519 key is generated in enclave memory at boot and never leaves it.
GET  /attestation -> pubkey + SEV-SNP report whose REPORT_DATA = sha512("agentseal:v1:" + pubkey)
                     + Google-signed instance identity token
POST /sign        -> {"message": str} -> {"signature": hex}  (bearer token required)
"""
import base64, hashlib, json, os, time, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives import serialization

MD = "http://metadata.google.internal/computeMetadata/v1/"

def md(path):
    req = urllib.request.Request(MD + path, headers={"Metadata-Flavor": "Google"})
    return urllib.request.urlopen(req, timeout=5).read().decode()

TOKEN = md("instance/attributes/sealed-token").strip()
KEY = Ed25519PrivateKey.generate()
PUB = KEY.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw).hex()
REPORT_DATA = hashlib.sha512(("agentseal:v1:" + PUB).encode()).digest()

def snp_report():
    base = "/sys/kernel/config/tsm/report"
    if os.path.isdir(base):
        d = os.path.join(base, "sealed%d" % int(time.time() * 1000))
        os.mkdir(d)
        try:
            with open(d + "/inblob", "wb") as f:
                f.write(REPORT_DATA)
            with open(d + "/outblob", "rb") as f:
                blob = f.read()
            with open(d + "/provider") as f:
                provider = f.read().strip()
            return blob, provider
        finally:
            os.rmdir(d)
    raise RuntimeError("no configfs-tsm")

REPORT, PROVIDER = snp_report()

def attestation():
    try:
        ident = md("instance/service-accounts/default/identity?audience=agentseal&format=full")
    except Exception as e:
        ident = None
    return {
        "tee": "amd-sev-snp",
        "provider": PROVIDER,
        "pubkey": PUB,
        "reportData": REPORT_DATA.hex(),
        "report": base64.b64encode(REPORT).decode(),
        "measurement": REPORT[0x90:0xC0].hex(),
        "identityToken": ident,
        "instance": md("instance/name"),
        "zone": md("instance/zone").split("/")[-1],
    }

class H(BaseHTTPRequestHandler):
    def _send(self, code, obj):
        b = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        if self.path == "/attestation":
            return self._send(200, attestation())
        if self.path == "/health":
            return self._send(200, {"ok": True, "pubkey": PUB})
        self._send(404, {"error": "not found"})

    def do_POST(self):
        if self.path != "/sign":
            return self._send(404, {"error": "not found"})
        if self.headers.get("authorization") != "Bearer " + TOKEN:
            return self._send(401, {"error": "unauthorised"})
        n = int(self.headers.get("content-length", "0"))
        msg = json.loads(self.rfile.read(n))["message"]
        self._send(200, {"signature": KEY.sign(msg.encode()).hex(), "pubkey": PUB})

    def log_message(self, *a):
        pass

ThreadingHTTPServer(("0.0.0.0", 8080), H).serve_forever()
