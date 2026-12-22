---
name: export-changes
description: Export finished code changes to one instruction file that Claude or Codex in the user's real code environment can apply to newer code, then prove the file with a script check and a blind trial run. Use when the user asks to export, hand over or copy changes to their real environment. Usage - /export-changes <feature name or ticket ids>
---

# Export changes to the real code environment

The user works in this local copy, then moves finished work to a separate real code base (another
git host, another AI account, possibly newer code). They do not want git steps. They upload one file
there. Your job is a file that is complete, clear, and tested.

Result: `docs/<feature>-changes.md`. Do not change any app code in this skill.

Script (Git Bash, from the unity-local root): `perl .claude/skills/export-changes/export-changes.pl`

## 1. Agree what is included

1. Run `list HEAD -- uldb/ngx-unity`. Use another folder if the work is there. If the work is already
   committed, use the commit just before it as the base instead of HEAD.
2. Leave out local-only files (`tools/mock-api`, `tools/proxy`, `dev.sh`, `.claude`, `docs`).
3. Compare the list with what the user asked for. If there are files that belong to other work, or
   one file mixes two pieces of work, tell the user and ask. Never include or drop a file silently.
   The script works on whole files, so it cannot split a mixed file.

## 2. Write the notes

In your scratchpad folder create a notes folder with these files, all plain ASCII. Read the full
diff first. Write for an AI that knows nothing about this conversation.

- `background.md`: a `#` title, the goal, tickets, and values that are assumed until someone confirms them.
- `prerequisites.md`: a list of existing symbols, components and routes the changes depend on. Check
  each one exists here. Include routes the code navigates to, and components, directives and modules used in templates.
- `checks.md`: a list of checks specific to this work, for example "each of these 15 functions has
  exactly one new case". Name every place when a file has many similar edits.
- `tests.md`: a list of what the user should test on screen, including nearby features that could break.
- `purposes.txt`: one line per file, `full/path/from/root|purpose`. Say what the change does and any trap
  (order matters, shared list must not change, context lines that must not be added,
  look-alike functions that must stay as they are). Give the path of every shared list or helper you mention.

Never put cookies, passwords, tokens or customer data in the notes. If the diff itself contains one, stop
and tell the user.

## 3. Build and check the file

`build HEAD <notes folder> docs/<feature>-changes.md -- <paths>`

It writes the file, then compares it with the real changes. It must print CHECK PASSED.
If the code changes later, build and trial again. `check HEAD <file> -- <paths>` tells if the file is out of date.

## 4. Blind trial run

1. `prepare HEAD docs/<feature>-changes.md uldb/ngx-unity` makes a clean old copy in `.export-trial`.
2. Start one `export-trial-runner` agent. Tell it only to follow its instructions. Do not explain the
   feature or give hints: it must succeed from the file alone. If that agent type is not available,
   start a general-purpose agent and give it the text of `.claude/agents/export-trial-runner.md`.
3. When it ends, run `compare HEAD -- <paths>`. Trust this result, not the agent's report.
4. For each difference, look at both versions. If the file was unclear, improve the notes, never the
   trial copy, then run `clean` and repeat from step 3 above. Stop after 3 trials and tell the user what
   still differs.
5. If all files match but the worker reported unclear points, check each one, fix the notes and build again.
   A new trial is optional when only wording changed. Tell the user if the final wording was not trialled.
6. Always run `clean` at the end.

## 5. Tell the user

- The file link, the check result and the trial result, including failed trials.
- What to paste in the real environment to apply it, and what to paste in a NEW session there to check it:
  - Apply: `Read <file> fully. Do Steps 1 to 4. Do not commit.`
  - Check: `Read <file> fully. Do only Step 5. Do not edit anything.`
- They only need to look at results that are not PASS, then build and test.
- Say plainly that the trial used the old code here, so it does not prove how the file behaves on newer
  code. That is what Step 5 is for. Neither one replaces the build and a screen test.
