import json

from tools.repo_tools import GitHubRepoTools
from tools.web_research import html_to_markdown, normalize_url


def test_html_to_markdown_removes_script_and_extracts_text():
    source = "<html><head><script>alert(1)</script></head><body><h1>Title</h1><p>Hello <b>world</b>.</p></body></html>"
    assert html_to_markdown(source) == "# Title\n\nHello world."


def test_normalize_url_rejects_non_http_and_local_targets():
    assert normalize_url("https://example.com/path") == "https://example.com/path"
    for value in ("file:///etc/passwd", "http://127.0.0.1/admin", "http://localhost/"):
        try:
            normalize_url(value)
        except ValueError:
            pass
        else:
            raise AssertionError(f"unsafe URL accepted: {value}")


def test_repo_tools_adds_issue_comment_using_scoped_repo():
    calls = []
    class Response:
        def __enter__(self): return self
        def __exit__(self, *args): return False
        def read(self, size=-1): return b'{"id":1}'
    def opener(request, timeout=0):
        calls.append((request.method, request.full_url, json.loads(request.data)))
        return Response()

    client = GitHubRepoTools("owner/repo", "token", opener=opener)
    result = client.comment_issue(7, "done")
    assert result == {"id": 1}
    assert calls[0][0:2] == ("POST", "https://api.github.com/repos/owner/repo/issues/7/comments")
    assert calls[0][2] == {"body": "done"}


def test_fetch_accepts_official_json_content_type(monkeypatch):
    from tools import web_research

    class Headers(dict):
        def get_content_charset(self):
            return "utf-8"

    class Response:
        headers = Headers({"Content-Type": "application/json; charset=utf-8"})
        def __enter__(self): return self
        def __exit__(self, *args): return False
        def geturl(self): return "https://api.worldbank.org/v2/country/EGY"
        def read(self, size=-1): return b'[{"page":1},{"country":"Egypt"}]'

    monkeypatch.setattr(web_research, "_assert_public_host", lambda url: None)
    monkeypatch.setattr(web_research.urllib.request, "build_opener", lambda *args: type("Opener", (), {"open": lambda self, request, timeout: Response()})())
    assert '"country": "Egypt"' in web_research._fetch("https://api.worldbank.org/v2/country/EGY")


def test_fetch_uses_descriptive_user_agent_and_accepts_xhtml(monkeypatch):
    from tools import web_research

    seen = {}
    class Headers(dict):
        def get_content_charset(self):
            return "utf-8"

    class Response:
        headers = Headers({"Content-Type": "application/xhtml+xml"})
        def __enter__(self): return self
        def __exit__(self, *args): return False
        def geturl(self): return "https://www.tra.gov.eg/"
        def read(self, size=-1): return b"<html><body><p>Official content</p></body></html>"

    class Opener:
        def open(self, request, timeout):
            seen.update(request.header_items())
            return Response()

    monkeypatch.setattr(web_research, "_assert_public_host", lambda url: None)
    monkeypatch.setattr(web_research.urllib.request, "build_opener", lambda *args: Opener())
    assert "Official content" in web_research._fetch("https://www.tra.gov.eg/")
    assert any(key.lower() == "user-agent" and "ENGINE-Research" in value for key, value in seen.items())


def test_public_host_dns_lookup_has_a_hard_timeout(monkeypatch):
    import subprocess
    from tools import web_research

    def slow_resolver(*args, **kwargs):
        assert kwargs["timeout"] == 4
        raise subprocess.TimeoutExpired(args[0], kwargs["timeout"])

    monkeypatch.setattr(web_research.subprocess, "run", slow_resolver)
    try:
        web_research._assert_public_host("https://example.gov.eg/")
    except ValueError as exc:
        assert "timed out" in str(exc).lower()
    else:
        raise AssertionError("DNS timeout must fail closed")


def test_public_host_dns_lookup_rejects_private_resolved_addresses(monkeypatch):
    import subprocess
    from tools import web_research

    class Completed:
        stdout = '["192.168.1.10"]'
        returncode = 0

    monkeypatch.setattr(web_research.subprocess, "run", lambda *args, **kwargs: Completed())
    try:
        web_research._assert_public_host("https://example.gov.eg/")
    except ValueError as exc:
        assert "non-public" in str(exc).lower()
    else:
        raise AssertionError("private DNS result must be rejected")


def test_public_enip_pages_snapshot_contains_required_static_assets():
    from pathlib import Path

    root = Path(__file__).resolve().parents[1] / "docs" / "enip"
    required = (
        "index.html",
        "assets/app.js",
        "assets/strategy.js",
        "assets/engine-bridge.js",
        "assets/styles.css",
        "data/demo-indicators.json",
        "data/sources.json",
        "data/strategy/modules.json",
        "data/funding/global-grants-atlas.json",
        "data/funding/grant-ready-projects.json",
        "data/official/capmas-economic-census-2022-2023.json",
        "data/official/capmas-economic-activity-2022-2023.json",
        "data/derived/capmas-analysis.json",
    )
    missing = [path for path in required if not (root / path).is_file()]
    assert not missing, f"ENIP public site snapshot is incomplete: {missing}"
    html = (root / "index.html").read_text(encoding="utf-8")
    assert 'src="assets/engine-bridge.js"' in html
    assert 'href="assets/styles.css"' in html
