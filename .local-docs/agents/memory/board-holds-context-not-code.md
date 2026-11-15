---
name: board-holds-context-not-code
description: "LOG, STATE and BACKLOG record what the code can't say (why, user's words, choices, causes), never a retelling of what was built"
metadata:
  node_type: memory
  type: feedback
  originSessionId: ab26070b-839e-495e-9861-4f5b299158e8
  modified: 2026-11-15T08:46:06.646Z
---

LOG, STATE and BACKLOG entries must not duplicate the code. Reference the code briefly (item, files, commit), then spend the words on context: why, what the user asked, said or picked, options rejected, root cause and evidence, gotchas, what was left out, what it unblocks. Keep entries compact, the same size as now or smaller.

**Why:** the user, 2026-11-15: a log that repeats what the code does "can't help us"; the files should hold "everything that the code itself… doesn't or can't have", above all context.

**How to apply:** before writing a log line, cut anything a reader could learn from the diff or the UI. Rule recorded in `.local-docs/agents/AGENTS.md`. Related: [[agent-run-board]], [[short-replies-keep-the-rest]].
