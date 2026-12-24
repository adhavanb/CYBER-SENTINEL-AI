"""Controlled HTTP/HTTPS egress proxy with DNS-pinning and private-IP blocking."""

from __future__ import annotations

import ipaddress
import select
import socket
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

BLOCKED_HOSTS = {"localhost", "localhost.localdomain", "metadata.google.internal", "metadata"}


def is_prohibited_ip(ip_str: str) -> bool:
    try:
        addr = ipaddress.ip_address(ip_str)
    except ValueError:
        return True
    if addr.is_loopback or addr.is_private or addr.is_link_local or addr.is_multicast or addr.is_reserved or addr.is_unspecified:
        return True
    if isinstance(addr, ipaddress.IPv6Address) and addr.ipv4_mapped is not None:
        return is_prohibited_ip(str(addr.ipv4_mapped))
    return False


def resolve_and_pin(host: str, port: int) -> tuple[str, int, int]:
    host_l = host.strip().lower().rstrip(".")
    if not host_l or host_l in BLOCKED_HOSTS or host_l.endswith(".local") or host_l.endswith(".internal"):
        raise PermissionError(f"Blocked internal host: {host}")
    infos = socket.getaddrinfo(host_l, port, type=socket.SOCK_STREAM)
    for family, _, _, _, sockaddr in infos:
        ip_str = sockaddr[0]
        if is_prohibited_ip(ip_str):
            raise PermissionError(f"Blocked prohibited IP: {ip_str}")
    if not infos:
        raise PermissionError(f"No DNS records for {host}")
    family, _, _, _, sockaddr = infos[0]
    return sockaddr[0], port, family


class EgressProxyHandler(BaseHTTPRequestHandler):
    def do_CONNECT(self) -> None:  # noqa: N802
        host, _, port_s = self.path.partition(":")
        port = int(port_s or 443)
        try:
            pinned_ip, pinned_port, family = resolve_and_pin(host, port)
            remote = socket.socket(family, socket.SOCK_STREAM)
            remote.settimeout(15)
            remote.connect((pinned_ip, pinned_port))
        except PermissionError as exc:
            self.send_error(403, str(exc))
            return
        except Exception as exc:
            self.send_error(502, str(exc))
            return

        self.send_response(200, "Connection Established")
        self.end_headers()
        self._tunnel(self.connection, remote)

    def _tunnel(self, client_sock: socket.socket, remote_sock: socket.socket) -> None:
        sockets = [client_sock, remote_sock]
        try:
            while True:
                readable, _, _ = select.select(sockets, [], [], 15)
                if not readable:
                    break
                for s in readable:
                    data = s.recv(8192)
                    if not data:
                        return
                    target = remote_sock if s is client_sock else client_sock
                    target.sendall(data)
        finally:
            remote_sock.close()

    def do_GET(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        if not parsed.hostname:
            self.send_error(400, "Absolute URL required")
            return
        try:
            resolve_and_pin(parsed.hostname, parsed.port or 80)
        except PermissionError as exc:
            self.send_error(403, str(exc))
            return
        self.send_error(501, "Use HTTPS CONNECT")


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 3128), EgressProxyHandler).serve_forever()
