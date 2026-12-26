"""Bounded public HTTPS reader. No cookies, browser profile, JavaScript or downloads to disk."""
import concurrent.futures
import http.client
import ipaddress
import json
import re
import socket
import ssl
import sys
from html.parser import HTMLParser
from urllib.parse import parse_qs, quote_plus, urljoin, urlsplit
from xml.etree import ElementTree

LIMIT = 1500000


def address(host):
    results = socket.getaddrinfo(host, 443, socket.AF_INET, socket.SOCK_STREAM)
    for result in results:
        ip = ipaddress.ip_address(result[4][0])
        if not ip.is_global or ip.is_multicast or ip.is_reserved:
            raise ValueError("Non-public address")
    return results[0][4][0]


def fetch(url):
    for _ in range(4):
        u = urlsplit(url)
        if (u.scheme != "https" or not u.hostname or u.port not in (None, 443)
                or u.username is not None or len(url) > 2048 or "\\" in url
                or not re.fullmatch(r"[a-zA-Z0-9.-]+", u.hostname) or "." not in u.hostname):
            raise ValueError("Unsupported URL")
        ip = address(u.hostname)
        connection = http.client.HTTPSConnection(u.hostname, timeout=7)
        try:
            raw = socket.create_connection((ip, 443), timeout=7)
            connection.sock = ssl.create_default_context().wrap_socket(raw, server_hostname=u.hostname)
            connection.request("GET", (u.path or "/") + ("?" + u.query if u.query else ""),
                               headers={"User-Agent": "MyJarvis/0.8 (local desktop research client)"})
            response = connection.getresponse()
            if response.status in (301, 302, 303, 307, 308):
                url = urljoin(url, response.getheader("Location"))
                continue
            if response.status != 200 or response.headers.get_content_type() not in (
                    "text/html", "text/plain", "application/xhtml+xml", "application/rss+xml",
                    "text/xml", "application/xml"):
                raise ValueError("Unavailable")
            data = response.read(LIMIT + 1)
            if len(data) > LIMIT:
                raise ValueError("Too large")
            return url, data.decode(response.headers.get_content_charset() or "utf-8", errors="replace")
        finally:
            connection.close()
    raise ValueError("Redirect limit")


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.title = []
        self.lines = []
        self.results = []
        self.skip = []
        self.heading = False
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "nav", "footer", "svg", "noscript", "template"):
            self.skip.append(tag)
        if tag == "title":
            self.heading = True
        if tag == "a" and "result__a" in dict(attrs).get("class", "").split():
            href = dict(attrs).get("href", "")
            self.results.append(parse_qs(urlsplit(href).query).get("uddg", [href])[0])

    def handle_endtag(self, tag):
        if self.skip and tag == self.skip[-1]:
            self.skip.pop()
        if tag == "title":
            self.heading = False

    def handle_data(self, text):
        if not self.skip and text.strip():
            (self.title if self.heading else self.lines).append(" ".join(text.split()))


def search(query):
    term = quote_plus(query[:350])
    try:
        hits = Page(fetch("https://html.duckduckgo.com/html/?q=" + term)[1]).results
        if hits:
            return hits
    except Exception:
        pass
    try:
        xml = fetch("https://www.bing.com/search?format=rss&q=" + term)[1]
        return [node.text for node in ElementTree.fromstring(xml).findall("./channel/item/link") if node.text]
    except Exception:
        return []


def read(item):
    url, terms = item
    try:
        final, html = fetch(url)
        page = Page(html)
        text = " ".join(page.lines)
        if len(text) < 100:
            raise ValueError("No readable content")
        chunks = [text[i:i+700] for i in range(0, len(text), 700)]
        top = max(chunks, key=lambda chunk: sum(word in chunk.lower() for word in terms))
        return dict(url=final, title=" ".join(page.title)[:120] or urlsplit(final).hostname, text=top)
    except Exception:
        return dict(url=url, title="Unavailable", text="")


def research(query, links):
    if not links:
        hosts = set()
        for url in search(query):
            try:
                host = urlsplit(url).hostname
                if host and host not in hosts and url.startswith("https://"):
                    links.append(url)
                    hosts.add(host)
            except ValueError:
                continue
            if len(links) == 5:
                break
    terms = set(re.findall(r"[a-z0-9]{4,}", re.sub(r"https?://\S+", "", query.lower())))
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        return list(pool.map(read, [(url, terms) for url in links[:5]]))


if __name__ == "__main__":
    request = json.load(sys.stdin.buffer)
    print(json.dumps(research(request["query"], request["links"])))
