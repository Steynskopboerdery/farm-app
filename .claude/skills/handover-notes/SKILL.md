---
name: handover-notes
description: Use to pass a task or answer between the chat and Claude Code, through the separate Handover Notes database. Check it at the start of work and post a note when handing something over.
---

# Handover Notes

A separate Supabase project, `xbkylewfgyrcheurhaxs`, table `handover_notes`. Not the farm database.

Columns: `project`, `from_side` (**must be `chat` or `claude_code`**), `note_type`, `title`, `body`, `status`, `reply`.

- **At the start of work:** read open notes for project FarmPlans (`execute_sql` select where status is not done). Do what they ask, or reply.
- **When finished or handing over:** insert a note with `from_side = 'claude_code'`, a short plain title, what was done, what is left, and where to look. When closing a note, set `reply` and `status`.
- Look at the table's real columns first (`list_tables`) as the allowed `note_type` and `status` values may be limited.
- Put no passwords, keys or personal details in notes.
