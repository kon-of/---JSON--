import pytest

from app.clone_style import StyleCloneError, _check_public, extract_style

HTML = """<html><head><meta name="theme-color" content="#ffffff">
<style>:root{--brand-primary:#e30613} body{background:#fafafa;color:#222;font-family:'Open Sans',Arial,sans-serif}
.btn{border-radius:4px;background:#e30613}</style></head><body><p style="color:#0057b8">x</p></body></html>"""


def test_extract_style_from_variables_and_body():
    s = extract_style(HTML, "")
    assert s == {"accent": "#e30613", "background": "#fafafa", "text": "#222222", "font": "Open Sans", "radius": 4}


def test_extract_style_falls_back_to_vivid_colors():
    css = "a{color:#0a7d3c} .x{background-color:#0a7d3c} .y{color:rgb(10,125,60)} body{background:#000}"
    s = extract_style("<html></html>", css)
    assert s["accent"] == "#0a7d3c"
    assert s["background"] == "#000000"
    assert s["text"] == "#f2f2f2"


@pytest.mark.parametrize("url", ["ftp://x.ru", "http://127.0.0.1/", "http://localhost:8000", "http://10.0.0.1"])
def test_blocks_private_and_bad_urls(url):
    with pytest.raises(StyleCloneError):
        _check_public(url)
