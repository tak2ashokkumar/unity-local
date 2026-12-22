{{BACKGROUND}}

## How to use this file

You are an AI coding agent working in the real code base. The changes below were made in another
copy of the same project. Apply all of them here: {{FILES}} files, of which {{NEW}} are new and
{{DELETED}} are deleted.

This code base may be newer than the copy the changes came from. Line numbers are left out on
purpose. Find each place by the class, function and surrounding code.

## Rules

1. Read the current version of each file before editing it.
2. In the diff blocks: a line starting with `-` is removed, `+` is added, and a line starting with
   a space is existing code shown only to help you find the place. Do not type the markers.
   The `@@ near: ... @@` line names the class or function around the change.
3. If the surrounding code is different here, keep the code that is here and add only the change
   described. Never restore old code because it appears in a context line, and never remove code
   that is not marked with `-`.
4. If a `-` line looks different here, do not overwrite it blindly. Read the "Purpose" of that file
   and make the same change in the current code.
5. If a change is already present, skip it and say so. Do not add it twice.
6. If a file was moved or renamed, search for its class name and use the new location.
7. If you cannot tell how a change fits, leave that place alone, continue with the rest and report it.
8. Do not refactor, reformat, rename or fix anything else. Keep each file's line endings. Apply the
   code as written even where it differs from this project's style rules. Mention it in the report.
9. Use plain ASCII in comments.
10. Do not commit or push. Do not call any live API. Follow this project's own rules on running
    commands and builds.

## Step 1: check these exist before editing

The changes depend on them. If one is missing, look for its new name. If there is none, stop and
report it.

{{PREREQUISITES}}

## Step 2: apply the changes

{{CHANGES}}
## Step 3: check your work

- All {{FILES}} files are changed, already had the change, or are listed as a problem.
- No duplicate `case`, import, route or option was added.
- Every new symbol is imported, and no import is left unused by these changes.
- The final diff has nothing unrelated. If the code here matched the other copy it is {{ADDED}} added
  and {{REMOVED}} removed lines. A small difference is fine if you can explain it.
  If you cannot run a git diff, say that this point was not checked.
{{CHECKS}}

## Step 4: report back

- Files applied as written.
- Files where the code was different, and how you adapted the change.
- Changes that were already present.
- Anything not applied, and why.

Then ask the user to run Step 5 in a new session, and to build and test:

{{TESTS}}

## Step 5: independent check, in a NEW session

Do this step only if the user asked you to CHECK the changes, not to apply them. It must be a
session that did not apply them.

You are read-only: do not edit, commit or call any API. Do not trust the report of the session that
applied the changes. Look at the code yourself.

1. For each of the {{FILES}} files in Step 2, open the current file and look for every `+` and `-` line.
2. Give each file one result:
   - PASS: every change is there as written, in the right class and function.
   - ADAPTED: the text differs, but the code does what "Purpose" says. Show the difference.
   - MISSING: all or part of a change is not there.
   - WRONG: it is in the wrong place, is duplicated, or does not do what "Purpose" says.
3. Read the uncommitted diff of the repo. Report each removed line that is not marked `-` in Step 2,
   and each changed file that is not in Step 2. These may be newer code lost by mistake.
4. Go through the Step 1 and Step 3 lists again.
5. Report the count of each result out of {{FILES}}, then details for everything that is not PASS. If you
   could not check something, say so. Never mark it PASS.
