---
name: ruun-v14-automation-mcp
description: Use the RUUN v14 MCP tools, scoped automation and release QA with repository-local guidance.
---
# RUUN v14 Automation
Canonical library: https://github.com/ardagokmen765-cell/world-is-best-LLM-agent-soul
- Preserve existing repository instructions, user changes and permissions. Use task-relevant skills, not all 1,098 at once.
- From a reviewed canonical checkout, run python release_check.py. Use the documented installer in dry-run mode first. Register the legacy local MCP server only in a supported host after review; see MCP_GUIDE.md.
- MCP tools cover catalogue lookup, routing, dependency planning, read-only QA and evidence metadata. No arbitrary shell, remote deployment, repository writes or credential access through this server.
- Check actual CI results, local test evidence and version compatibility. Report PASS/FAIL/BLOCKED/NOT RUN accurately. Never auto-merge unknown code, bypass authorization or expose personal reference material.
- A repository router does not install the full catalogue, enable ChatGPT account memory, or change model capabilities.
