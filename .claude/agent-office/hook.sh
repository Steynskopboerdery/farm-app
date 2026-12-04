#!/bin/sh
# Agent Office: append one line to events.jsonl for each Claude Code hook.
# Usage: hook.sh pre|post|sub-start|sub-stop|stop   (hook JSON arrives on stdin)
# It never blocks or fails Claude Code: any problem just exits 0.
command -v jq >/dev/null 2>&1 || exit 0
dir="${CLAUDE_PROJECT_DIR:-.}/.claude/agent-office"
[ -d "$dir" ] || exit 0
jq -c --arg k "${1:-pre}" '
  def short: tostring | gsub("\\s+"; " ") | .[0:70];
  def base: tostring | split("/") | last;
  def inp: (.tool_input // {});
  def what:
    (.tool_name // "") as $t
    | if   $t == "Edit" or $t == "MultiEdit" or $t == "NotebookEdit" then "Editing " + (inp.file_path // inp.notebook_path // "a file" | base)
      elif $t == "Write" then "Writing " + (inp.file_path // "a file" | base)
      elif $t == "Read"  then "Reading " + (inp.file_path // "a file" | base)
      elif $t == "Bash"  then "Running: " + (inp.description // inp.command // "a command" | short)
      elif $t == "Grep" or $t == "Glob" then "Searching for " + (inp.pattern // "something" | short)
      elif $t == "Task" or $t == "Agent" then "Briefing " + (inp.subagent_type // "a helper")
      elif $t == "WebFetch" or $t == "WebSearch" then "Looking something up online"
      elif $t == "TodoWrite" then "Updating the to-do list"
      elif ($t | startswith("mcp__")) then "Using " + ($t | split("__") | .[1:] | join(" ") | short)
      elif $t == "" then "Thinking"
      else $t end;
  {
    t: (now * 1000 | floor),
    agent: (if ($k == "sub-start" or $k == "sub-stop")
            then (.agent_type // .subagent_type // .agent_name // "helper")
            else (.agent_type // "main") end),
    status: (if $k == "stop" or $k == "sub-stop" then "done" else "working" end),
    text: (if   $k == "pre"       then what
           elif $k == "post"      then (what + " (done)")
           elif $k == "sub-start" then "Starting a sub-task"
           elif $k == "sub-stop"  then "Sub-task finished"
           else "Reply sent" end)
  }' >> "$dir/events.jsonl" 2>/dev/null
exit 0
