"""Клонирование стиля сайта по ссылке: цвета, шрифт и скругления из HTML и CSS страницы.

Браузер не может прочитать чужой сайт из-за CORS, поэтому страницу загружает backend.
"""
import ipaddress
import re
import socket
from collections import Counter
from html.parser import HTMLParser
from typing import Optional
from urllib.parse import urljoin, urlparse
from urllib.request import HTTPRedirectHandler, Request, build_opener

MAX_BYTES = 1_500_000
TIMEOUT = 8
USER_AGENT = "Mozilla/5.0 (compatible; ISSFormsStyleCloner/1.0)"

HEX_RE = re.compile(r"#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b")
RGB_RE = re.compile(r"rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})(?:[\s,/]+([\d.]+%?))?\s*\)")
VAR_RE = re.compile(r"--([\w-]*(?:primary|accent|brand|main|theme)[\w-]*)\s*:\s*([^;}{]+)", re.I)
RULE_RE = re.compile(r"([^{}]+)\{([^{}]*)\}")
DECL_RE = re.compile(r"([\w-]+)\s*:\s*([^;]+)")
GENERIC_FONTS = {"serif", "sans-serif", "monospace", "system-ui", "cursive", "fantasy", "inherit", "initial",
                 "-apple-system", "blinkmacsystemfont", "ui-sans-serif", "ui-serif", "ui-monospace"}


class StyleCloneError(Exception):
    pass


def _check_public(url: str) -> None:
    """Защита от SSRF: только http(s) и только публичные адреса."""
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise StyleCloneError("Нужна ссылка вида https://example.ru")
    try:
        infos = socket.getaddrinfo(parsed.hostname, parsed.port or (443 if parsed.scheme == "https" else 80))
    except socket.gaierror:
        raise StyleCloneError(f"Не удалось найти сайт {parsed.hostname}")
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if not ip.is_global:
            raise StyleCloneError("Адрес ведёт во внутреннюю сеть — такие ссылки запрещены")


class _SafeRedirect(HTTPRedirectHandler):
    """Каждый редирект тоже проверяем: нельзя увести запрос во внутреннюю сеть."""
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        _check_public(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


_opener = build_opener(_SafeRedirect)


def _fetch(url: str) -> str:
    _check_public(url)
    req = Request(url, headers={"User-Agent": USER_AGENT, "Accept": "text/html,text/css,*/*"})
    try:
        with _opener.open(req, timeout=TIMEOUT) as resp:
            data = resp.read(MAX_BYTES)
            charset = resp.headers.get_content_charset() or "utf-8"
    except StyleCloneError:
        raise
    except Exception as e:  # сеть, таймаут, 4xx/5xx
        raise StyleCloneError(f"Не удалось загрузить {url}: {e}")
    return data.decode(charset, errors="replace")


class _PageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.css_links = []
        self.inline_css = []
        self.theme_color = None
        self._in_style = False

    def handle_starttag(self, tag, attrs):
        a = {k.lower(): (v or "") for k, v in attrs}
        if tag == "link" and "stylesheet" in a.get("rel", "").lower() and a.get("href"):
            self.css_links.append(a["href"])
        elif tag == "meta" and a.get("name", "").lower() == "theme-color":
            self.theme_color = a.get("content")
        elif tag == "style":
            self._in_style = True
        if a.get("style"):
            self.inline_css.append("x{" + a["style"] + "}")

    def handle_endtag(self, tag):
        if tag == "style":
            self._in_style = False

    def handle_data(self, data):
        if self._in_style:
            self.inline_css.append(data)


def _to_hex(value: str) -> Optional[str]:
    value = value.strip()
    m = HEX_RE.search(value)
    if m:
        h = m.group(1)
        if len(h) == 3:
            h = "".join(c * 2 for c in h)
        return "#" + h.lower()
    m = RGB_RE.search(value)
    if m:
        alpha = m.group(4)
        if alpha and not alpha.endswith("%") and float(alpha) < 0.5:
            return None
        r, g, b = (min(255, int(x)) for x in m.groups()[:3])
        return f"#{r:02x}{g:02x}{b:02x}"
    if value.lower() in ("white", "#fff"):
        return "#ffffff"
    if value.lower() == "black":
        return "#000000"
    return None


def _saturation(hex_color: str) -> float:
    r, g, b = (int(hex_color[i:i + 2], 16) / 255 for i in (1, 3, 5))
    mx, mn = max(r, g, b), min(r, g, b)
    if mx == mn:
        return 0.0
    light = (mx + mn) / 2
    return (mx - mn) / (1 - abs(2 * light - 1))


def _luminance(hex_color: str) -> float:
    r, g, b = (int(hex_color[i:i + 2], 16) / 255 for i in (1, 3, 5))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def extract_style(html: str, css: str) -> dict:
    """Чистая функция без сети — удобно тестировать."""
    parser = _PageParser()
    parser.feed(html)
    all_css = css + "\n" + "\n".join(parser.inline_css)
    all_css = re.sub(r"/\*.*?\*/", "", all_css, flags=re.S)

    background = text = font = None
    radius_counter: Counter = Counter()
    color_counter: Counter = Counter()
    for selectors, body in RULE_RE.findall(all_css):
        sel = {s.strip().lower() for s in selectors.split(",")}
        decls = {k.lower(): v.strip() for k, v in DECL_RE.findall(body)}
        is_root = bool(sel & {"body", "html", ":root", "html body"})
        if is_root:
            bg = decls.get("background-color") or decls.get("background")
            if bg and not background:
                background = _to_hex(bg)
            if decls.get("color") and not text:
                text = _to_hex(decls["color"])
            if decls.get("font-family") and not font:
                font = decls["font-family"]
        if not font and decls.get("font-family") and any(s in ("h1", "p", "button", "a") for s in sel):
            font = decls["font-family"]
        if "border-radius" in decls and any(re.search(r"\b(button|btn|input)\b", s) for s in sel):
            m = re.match(r"(\d+(?:\.\d+)?)px", decls["border-radius"])
            if m:
                radius_counter[min(32, round(float(m.group(1))))] += 1
        for prop in ("background-color", "background", "color", "border-color", "fill"):
            if prop in decls:
                hx = _to_hex(decls[prop])
                if hx:
                    color_counter[hx] += 1

    accent = None
    for _, value in VAR_RE.findall(all_css):  # --primary-color: #...
        accent = _to_hex(value)
        if accent and _saturation(accent) > 0.25:
            break
        accent = None
    if not accent and parser.theme_color:
        tc = _to_hex(parser.theme_color)
        if tc and _saturation(tc) > 0.25:
            accent = tc
    if not accent:
        vivid = [(n, c) for c, n in color_counter.items() if _saturation(c) > 0.35 and 0.08 < _luminance(c) < 0.85]
        if vivid:
            accent = max(vivid)[1]

    if font:
        families = [f.strip().strip("'\"") for f in font.split(",")]
        font = next((f for f in families if f and f.lower() not in GENERIC_FONTS and not f.startswith("var(")), None)

    background = background or "#ffffff"
    if not text:
        text = "#f2f2f2" if _luminance(background) < 0.35 else "#1a1a1a"
    return {
        "accent": accent or "#111111",
        "background": background,
        "text": text,
        "font": font,
        "radius": radius_counter.most_common(1)[0][0] if radius_counter else None,
    }


def clone_style(url: str) -> dict:
    url = url.strip()
    if not re.match(r"^https?://", url, re.I):
        url = "https://" + url
    html = _fetch(url)
    parser = _PageParser()
    parser.feed(html)
    css_parts = []
    for href in parser.css_links[:4]:
        try:
            css_parts.append(_fetch(urljoin(url, href)))
        except StyleCloneError:
            continue
    style = extract_style(html, "\n".join(css_parts))
    style["source"] = url
    return style
