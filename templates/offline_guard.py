"""Offline guard for the live offline test (docs/05-quality.md section 3).

While it is on, every connection to anything but this computer (127.0.0.1, ::1)
is refused at once and recorded. It covers plain sockets, name lookups and
asyncio's own connect paths (Windows Proactor and the selector loops), so async
clients such as httpx.AsyncClient can't slip past. It can't cover uvloop (installed
by uvicorn[standard] on macOS and Linux), which connects without Python's sockets, so it
refuses to start when uvloop is in use: run the server with loop="asyncio" in this test.

Copy it into the app's tests folder and use it like this:

    from offline_guard import offline_guard, BlockedConnection

    def test_chat_works_offline(live_server):
        with offline_guard() as attempts:
            answer = live_server.chat("hello")      # a streamed answer arrives
        assert answer
        assert attempts == []                       # nothing tried to go outside

    def test_guard_blocks_outside():               # prove the guard itself
        import asyncio, pytest
        with offline_guard():
            with pytest.raises(BlockedConnection):
                asyncio.run(asyncio.open_connection("192.0.2.1", 80))

Standard library only.
"""
from __future__ import annotations

import asyncio.proactor_events as _proactor
import asyncio.selector_events as _selector
import ipaddress
import socket
import sys
from contextlib import contextmanager

LOCAL_NAMES = {"localhost", "127.0.0.1", "::1"}


class BlockedConnection(ConnectionRefusedError):
    """Raised instead of connecting while the guard is on."""


def _is_local(host) -> bool:
    if host is None:
        return True
    if isinstance(host, bytes):
        host = host.decode("ascii", "ignore")
    host = str(host).strip("[]").split("%")[0]
    if host.lower() in LOCAL_NAMES:
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


@contextmanager
def offline_guard():
    """Refuse every outside connection inside the with-block; yields the list of blocked hosts."""
    if "uvloop" in sys.modules:
        raise RuntimeError("offline guard: uvloop is loaded and would slip past; start uvicorn with loop='asyncio' for this test")
    attempts: list[str] = []

    def check(address):
        if not isinstance(address, tuple):      # a local socket path (AF_UNIX)
            return
        host = address[0]
        if not _is_local(host):
            attempts.append(str(host))
            raise BlockedConnection(f"offline guard: connection to {host} blocked")

    orig_connect = socket.socket.connect
    orig_connect_ex = socket.socket.connect_ex
    orig_getaddrinfo = socket.getaddrinfo
    orig_proactor = _proactor.BaseProactorEventLoop.sock_connect
    orig_selector = _selector.BaseSelectorEventLoop.sock_connect

    def connect(self, address):
        check(address)
        return orig_connect(self, address)

    def connect_ex(self, address):
        check(address)
        return orig_connect_ex(self, address)

    def getaddrinfo(host, *args, **kwargs):
        if not _is_local(host):
            attempts.append(str(host))
            raise BlockedConnection(f"offline guard: name lookup for {host} blocked")
        return orig_getaddrinfo(host, *args, **kwargs)

    async def proactor_sock_connect(self, sock, address):
        check(address)
        return await orig_proactor(self, sock, address)

    async def selector_sock_connect(self, sock, address):
        check(address)
        return await orig_selector(self, sock, address)

    socket.socket.connect = connect
    socket.socket.connect_ex = connect_ex
    socket.getaddrinfo = getaddrinfo
    _proactor.BaseProactorEventLoop.sock_connect = proactor_sock_connect
    _selector.BaseSelectorEventLoop.sock_connect = selector_sock_connect
    try:
        yield attempts
    finally:
        socket.socket.connect = orig_connect
        socket.socket.connect_ex = orig_connect_ex
        socket.getaddrinfo = orig_getaddrinfo
        _proactor.BaseProactorEventLoop.sock_connect = orig_proactor
        _selector.BaseSelectorEventLoop.sock_connect = orig_selector
