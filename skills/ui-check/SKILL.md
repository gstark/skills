---
name: ui-check
description: Looks at a visible change in the running app before you report it as done. Use after a change to a web page, a component, a native app window, or a menu bar item, and when the user asks to see or screenshot a screen.
---

# UI check

A UI change is done when you have seen it. The proof is a screenshot that you read, not "it should work".

## Steps

1. Look for the repository's own proof workflow: a `ui-proof` skill, a `proof` recipe in the justfile, or a proof section in AGENTS.md. If one exists, follow it instead of this skill.
2. Get the screen running. Use the web path or the native path below.
3. Capture each changed screen. Capture only the changed part when it sits inside a larger page.
4. Click each new control, and capture the state it leads to.
5. Read every capture with your image tool. Compare it with the request.
6. Fix what is wrong, and capture again.
7. Stop each server and app that you started.
8. Report. Embed each PNG with its absolute path. Name the URL, the user you signed in as, and what you did not check.

The check is complete when you have read a capture of every changed screen and every new control.

## Web path

- Find the dev server port in `.env*`, the Vite config, or AGENTS.md. Run `/usr/sbin/lsof -nP -iTCP -sTCP:LISTEN` to see what answers.
- Use the user's dev server when it answers. Otherwise start your own on a free port in your worktree. Save its PID, and kill its process group when you finish.
- Sign in with the dev login or a seed user. If you cannot find one, ask the user once, and add the answer to AGENTS.md.
- Capture with the browser tool you have: the Chrome DevTools MCP server, Playwright, or the T3 Code browser panel.
- Capture at desktop width (1440) and at phone width (390). Add the dark theme when the change touches color.

## Native path

- Build Debug into the project's build folder. Launch that build, not the installed copy.
- Ask the user once in the thread before you launch. The window opens on their screen.
- Capture with `/usr/sbin/screencapture -x <file>.png`. A black image or an error means the terminal has no Screen Recording permission.
- When `screencapture` fails, or you must click, use Codex computer use as `~/.claude/CLAUDE.md` says.
- Codex cannot click menu bar items. For a menu bar change, ask the user for a screenshot.

## When you cannot see the screen

Stop after one failed try on each tool. Tell the user what failed and the fix:

- Screen Recording and Accessibility for T3 Code and Codex, in System Settings > Privacy & Security.
- A signed-in browser profile or a dev login for the app.

Then report the change as not checked.
