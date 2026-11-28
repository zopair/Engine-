"""Run one ENIP v1 task and write a correlated JSON result envelope."""
from __future__ import annotations

import argparse
import json
import os
import platform
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from core.provider_orchestrator import ProviderOrchestrator, ProviderError
from integrations.enip_bridge import build_prompt, build_result, validate_task
from integrations.enip_research import collect_research


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--task-file", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    try:
        task = json.loads(args.task_file.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"Invalid task JSON: {exc}", file=sys.stderr)
        return 2
    errors = validate_task(task)
    if errors:
        print("\n".join(f"- {error}" for error in errors), file=sys.stderr)
        return 2

    request_id = task["task_id"]
    research = collect_research(task)
    try:
        response = ProviderOrchestrator().complete(
            build_prompt(task, research.get("sources", [])),
            max_tokens=int(os.getenv("ENGINE_MAX_TOKENS", "1000")),
            request_id=request_id,
        )
    except (ProviderError, ValueError) as exc:
        print(f"ENGINE execution failed: {type(exc).__name__}: {exc}", file=sys.stderr)
        return 3

    result = build_result(
        task,
        response,
        engine_version=os.getenv("GITHUB_SHA", "local"),
        generated_at=datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        research=research,
    )
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Result written for {request_id}: {args.output} ({result['status']})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
