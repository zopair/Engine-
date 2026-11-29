"""Bounded ENIP evidence collection using ENGINE's SSRF-checked web research."""
from __future__ import annotations

from typing import Any
from urllib.error import URLError
from urllib.parse import urlsplit

from tools.web_research import WebResearch, normalize_url

MAX_SEARCH_QUERIES = 2
MAX_SOURCES = 4
MAX_EXCERPT_CHARS = 2000
MIN_SUBSTANTIVE_CHARS = 120
BLOCKED_CONTENT_MARKERS = (
    "request rejected", "requested url was rejected", "access denied",
    "403 forbidden", "captcha", "verify you are human", "cloudflare ray id",
)


def _safe_error_detail(exc: Exception) -> str:
    """Expose a bounded transport reason without leaking request headers or credentials."""
    reason = getattr(exc, "reason", None)
    detail = str(reason if reason is not None else exc).strip()
    detail = " ".join(detail.split())
    return detail[:180] or type(exc).__name__


def _is_substantive_content(value: str) -> bool:
    normalized = " ".join(value.split())
    lowered = normalized.casefold()
    if len(normalized) < MIN_SUBSTANTIVE_CHARS:
        return False
    return not any(marker in lowered for marker in BLOCKED_CONTENT_MARKERS)


def collect_research(task: dict[str, Any], research: Any | None = None) -> dict[str, Any]:
    """Fetch a small, auditable set of HTTPS sources; failures never abort a task."""
    client = research or WebResearch()
    sources: list[dict[str, str]] = []
    limitations: list[str] = []
    seen: set[str] = set()

    def add_candidate(title: str, url: str, source_type: str) -> None:
        if len(sources) >= MAX_SOURCES:
            return
        try:
            normalized = normalize_url(url)
            if urlsplit(normalized).scheme != "https" or normalized in seen:
                return
        except (TypeError, ValueError):
            return
        seen.add(normalized)
        item = {
            "title": (title or "Untitled source").strip()[:200],
            "url": normalized,
            "source_type": source_type,
            "status": "provided_unverified",
            "excerpt": "",
        }
        try:
            excerpt = client.fetch_markdown(normalized, max_chars=MAX_EXCERPT_CHARS)
            excerpt = excerpt.strip()[:MAX_EXCERPT_CHARS] if isinstance(excerpt, str) else ""
            if _is_substantive_content(excerpt):
                item["status"] = "fetched"
                item["excerpt"] = excerpt
            else:
                limitations.append(
                    f"Source content was blocked or insufficient for evidence from {normalized}."
                )
        except Exception as exc:  # Network and parser failures are non-fatal by design.
            detail = _safe_error_detail(exc)
            limitations.append(
                f"Could not fetch {normalized}: {type(exc).__name__}: {detail}."
            )
        sources.append(item)

    for item in task.get("evidence", []):
        if isinstance(item, dict) and isinstance(item.get("url"), str):
            add_candidate(item.get("label", "Provided reference"), item["url"], "provided_reference")

    queries = [
        task.get("objective", ""),
        f"{task.get('module_id', '')} Egypt",
    ]
    for query in queries[:MAX_SEARCH_QUERIES]:
        if len(sources) >= MAX_SOURCES:
            break
        if not isinstance(query, str) or not query.strip():
            continue
        try:
            results = client.search(query[:300], limit=MAX_SOURCES)
        except Exception as exc:
            detail = _safe_error_detail(exc)
            limitations.append(
                f"Search failed for query '{query[:100]}': {type(exc).__name__}: {detail}."
            )
            continue
        for result in results if isinstance(results, list) else []:
            if not isinstance(result, dict) or not isinstance(result.get("url"), str):
                continue
            add_candidate(result.get("title", "Search result"), result["url"], "web_search_result")
            if len(sources) >= MAX_SOURCES:
                break

    fetched_count = sum(source["status"] == "fetched" for source in sources)
    if fetched_count == 0:
        limitations.append("No source page content was successfully retrieved; findings remain preliminary.")
    return {"sources": sources, "fetched_count": fetched_count, "limitations": limitations}
