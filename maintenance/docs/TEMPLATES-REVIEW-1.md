# Templates Review 1

Date: 2026-12-09 12:06, on branch `master`, commit `91921a5`, with the
uncommitted changes to `github-commit/SKILL-liquid.md` and to three
scripts in `maintenance/scripts/`.

After #1 was fixed, the paths, the counts, and the line numbers of the
other items were updated to the merged `_micro-os-plus` folder.

## Scope

The templates of the skills and of the instructions for Claude Code and
GitHub Copilot:

- `templates/common/CLAUDE-liquid.md`;
- `templates/common/.github/copilot-instructions-liquid.md`;
- `templates/common/.github/skills/` (the files at the root, and the
  `_micro-os-plus` folder; `_micro-os-plus-iii` is now a link to it,
  see #1);
- `templates/first-time/.claude/project-liquid.md` and
  `templates/first-time/.claude/skills/project-liquid.md`.

The `_xpack` and `_xpack-dev-tools` folders are not reviewed. The main
focus is on the common templates and on those rendered for µOS++ IIIe;
the other branches of the conditional templates are checked only for
consistency.

In this report, `skills/` stands for
`templates/common/.github/skills/`, and the `-liquid` suffix of the
file names is omitted.

## Summary

26 items: #1 to #17 and #19 to #26 fixed, and #18 withdrawn.
All items are fixed or withdrawn; none is committed yet.

## Structure

### 1. The two µOS++ skill folders are identical, and describe IVe (fixed)

`skills/_micro-os-plus/` and `skills/_micro-os-plus-iii/` are byte for
byte identical (`diff -r` reports no difference). Every fix must be
made twice, and a fix applied to only one copy produces a silent
divergence.

The IIIe copy is not adapted to IIIe. It describes the IVe layout:

- the `include/micro-os-plus/<name>.h` headers and an `inlines/` folder;
- the `MICRO_OS_PLUS_..._H_` header guards;
- the `micro_os_plus` namespace and the
  `classes--micro-os-plus--<name>.html` pages;
- C++20, with no exceptions and no RTTI.

The rtos project of the suite undoes these facts in four separate
`<skill>/project.md` files (for example, "There is no `inlines/`
folder" appears in both `code-review/project.md` and
`doxygen-review/project.md`).

Two solutions:

- make `_micro-os-plus-iii` specific to IIIe, moving in the facts that
  are now in the `project.md` files of the rtos project;
- remove the copy, render `_micro-os-plus` for both editions, and
  express the differences with `isMicroOsPlusIII`.

Fixed (not yet committed) with the second solution:

- `skills/_micro-os-plus-iii` and `.github/workflows/_micro-os-plus-iii`
  (also identical copies) are links to the `_micro-os-plus` folders
  beside them;
- `generate-top-commons.mjs` lists the template files with
  `follow: true`, since without it a link to a folder is listed as a
  single file; it also skips `website-api-review` for IIIe when
  `useDoxygen` is not set, as for IVe;
- `code-review`, `design-review`, `doxygen-review`,
  `website-api-review`, `xcdl`, and `website-api-review/common.md` have
  `isMicroOsPlusIII` branches for the IIIe layout (`include/cmsis-plus/`,
  no `inlines/` folder, the `internal` namespaces, the
  `CMSIS_PLUS_..._H_` guards, `<cmsis-plus/os-app-config.h>`, and the
  `os` namespace); rendered with `isMicroOsPlusIII` false, the
  templates give the same text as before, except for one line rewrapped
  to 80 characters;
- the `CLAUDE.md` of this project records the links.

The facts of IIIe that the rtos project states in its
`<skill>/project.md` files are now also in the templates; removing them
from rtos is a change of that project.

## Statements That Are False in Every Generated Project

### 2. `copilot-instructions.md` is said to hold rules it lacks (fixed)

Four templates claim that `.github/copilot-instructions.md` points to
the skills, requires an approval, or contains the "Language and Tone"
rules:

- `skills/github-commit/SKILL.md`, line 24;
- `skills/_micro-os-plus/doxygen-review/SKILL.md`, lines 42–45;
- `skills/_micro-os-plus/website-api-review/SKILL.md`, line 445;
- `skills/website-review/SKILL.md`, line 328.

The generated file has three lines, which only point to `CLAUDE.md`;
the "Language and Tone" section is in `CLAUDE.md`.

Fixed (not yet committed), together with #3: the four sentences name
the sections of `CLAUDE.md` ("Git Commits", "Documentation", and
"Language and Tone"). The same claim was also corrected in
`skills/website-review/SKILL.md` (the project rules, line 264), in
`skills/README.md` (line 16), and in three templates of
`skills/_xpack/` (`tsdoc-rules.md`, `code-review`, and
`website-api-review`), outside the scope of this review.

### 3. Copilot never reads `.claude/project.md` (fixed)

`copilot-instructions.md` sends Copilot to `CLAUDE.md`, whose project
rules come from the `@.claude/project.md` import line. That import
syntax belongs to Claude Code, and Copilot does not resolve it. The
pointer must also name `.claude/project.md`. Separately, "overview,
layout and build commands" lacks the Oxford comma.

Fixed (not yet committed): `copilot-instructions.md` names both
`CLAUDE.md` and `.claude/project.md`, says that the second takes
precedence, and explains why both are named; the skills are mentioned
only where `CLAUDE.md` names them (not for xPack Dev Tools).

### 4. The pragma example of `CLAUDE.md` triggers a Clang warning (fixed)

The example in `CLAUDE-liquid.md`, lines 126–135, places
`#pragma GCC diagnostic ignored "-Wredundant-tags"` under `__GNUC__`
only. A probe confirms that Clang reports
`unknown warning group '-Wredundant-tags', ignored
[-Wunknown-warning-option]`. The GCC-only pragma needs an
`#if !defined(__clang__)` guard; as written, the example breaks the
rule that it illustrates.

Fixed (not yet committed): the GCC-only pragma is in the `#else` branch
of the `defined(__clang__)` test, as in the IIIe headers (for example
`rtos/include/cmsis-plus/posix-io/io.h`), and the text explains why.
The example compiles without warnings with Clang (`-Weverything
-Werror`) and with `arm-none-eabi-g++` 15.2 (`-Wall -Wextra
-Wredundant-tags -Waggregate-return -Werror`).

### 5. `README.md` gives wrong paths (fixed)

- `README-liquid.md`, line 192, names the stub
  `templates/first-time/.github/skills/project-liquid.md`; the real
  path is `templates/first-time/.claude/skills/project-liquid.md`.
- Lines 188–191 list only `_micro-os-plus/` and `_xpack/` as the
  folders of the kinds of projects; `_micro-os-plus-iii/` and
  `_xpack-dev-tools/` are missing.
- Line 20 is longer than 80 characters, and "meson" should be
  "Meson".

Fixed (not yet committed): the path of the stub is corrected, the list
names `_micro-os-plus/`, `_micro-os-plus-iii/` (and that it is a link,
see #1), and `_xpack/`, the long line is rewrapped, and "Meson" is
capitalised. The item was partly wrong: `.github/skills/` has no
`_xpack-dev-tools/` folder, since those projects have no skills (see
#18); the list says so instead of naming the folder.

## Inconsistent with the New `github-commit` Rule

### 6. `review-common.md` requires a GitHub issue for every item (fixed)

Step 2 of "Acting on an Item" (`skills/review-common.md`, lines
199–201) offers to create an issue for every item, "since the commit
subject refers to it". It applies to the items of the consistency
check, of the Doxygen review, and of the website reviews as well. Under
the new rule of `github-commit`, an issue is required only for the
findings of a code review or of a design review.

Fixed (not yet committed): step 2 refers to "GitHub Issues" in
`github-commit`; it offers to create an issue only for the items of a
code review or of a design review, and, for the other reviews, uses an
issue only when the user gives one. The "One item at a time" paragraph
now says "from the GitHub issue, if any".

### 7. `CLAUDE.md` asks for the closing comment after the commit (fixed)

`CLAUDE-liquid.md`, lines 261–263: "After committing a fix … add the
closing comment". The `github-commit` skill posts the comment only
after the push, and only when the commit has `Fixes #N`.

Fixed (not yet committed): the bullet now says "After a commit with a
`Fixes #N` trailer is pushed, add the closing comment".

## Boilerplate Not Yet Fixed Outside `github-commit`

### 8. The opening "Read …" paragraph is broken in 10 templates (fixed)

The paragraph reads "Read `.github/skills/project-defaults.md`,
`.github/skills/project.md` first, and `project.md` in this folder": it
lacks an "and", has a line longer than 80 characters, and does not
state the precedence. It is in:

- `consistency-check`, `create-github-issue`, `create-javascript-mjs`,
  `rewrite-bash-to-javascript`, and `website-review`;
- the five µOS++ skills, in `skills/_micro-os-plus/`.

The corrected paragraph of `github-commit` can be reused.

Fixed (not yet committed): the ten paragraphs, and the two of
`skills/_xpack/` (`code-review` and `design-review`), follow the
paragraph of `github-commit`. The paragraphs of the review skills name
`review-common.md` (and the other shared files) first, then the
project facts, which take precedence over all of them. The paragraph
of `skills/_xpack/website-api-review/SKILL.md`, which omitted
`project-defaults.md` entirely, was corrected in the same way.

### 9. 23 references place the default headings in `project.md` (fixed)

The headings "Tests", "Probes", "Generated Files", "Files Not to
Commit", "Review Documents", "Breaking Changes", "Documentation
Updates", and "Paths" are cited as "in `.github/skills/project.md`",
although their defaults are in `project-defaults.md`. The references
are in `review-common`, `create-github-issue`, `consistency-check`,
`create-javascript-mjs`, `code-review`, `design-review`,
`doxygen-review`, and `website-api-review`.

Fixed (not yet committed): the references say "in the project facts",
a term that the opening paragraph of each skill, and "the project
facts" in `review-common.md`, define as the two files. With the copies
of #1 removed, 17 references remained; two more were corrected in
`skills/_xpack/code-review/SKILL.md`.

### 10. `CLAUDE.md` omits `project-defaults.md` (fixed)

`CLAUDE-liquid.md`, line 242, says that "all the skills read the facts
of this project in `.github/skills/project.md`". The precedence stated
in `review-common.md`, lines 37–38, omits `project-defaults.md` as
well.

Fixed (not yet committed): `CLAUDE.md` names both files;
`review-common.md` names the two files "the project facts", and states
that `project.md` takes precedence over `project-defaults.md`, and both
over `review-common.md`.

## Contradictory Rules

### 11. The tests are described twice, differently (fixed)

- `CLAUDE-liquid.md`, lines 185–210, gives
  `xpm run link-dependencies --config <name>` without `-C tests`;
  `project-defaults.md` has it.
- The example actions of `project-defaults.md`,
  `test-qemu-cortex-m33-cmake-gcc` and
  `test-raspberry-pi-pico-2-arm-cmake-gcc`, do not exist in the
  `rtos/tests/package.json` of IIIe.
- `CLAUDE-liquid.md` also has "non-qemu" in lower case, and the
  awkward "run one by one specific actions".

Fixed (not yet committed): "Testing" in `CLAUDE.md` and "Tests" in
`project-defaults.md` state the same rules: every command has
`-C tests`, the single configuration is run with `setup`, `build`, and
`test`, the tests on QEMU run directly, and those on a physical board
only after the user confirms that it is connected and powered up. The
examples name the `test-qemu-cortex-*` actions, which exist in IIIe and
in IVe, instead of two actions that IIIe does not have. A Liquid
comment in each template asks to keep them in step. The rules remain
in both files, since `CLAUDE.md` is read in every session, and the
skills read the project facts.

### 12. The location of `inlines/` is described in five ways (fixed)

- `CLAUDE-liquid.md`: "the `inlines` folder";
- `review-common.md`: `inlines/`;
- `code-review`: an `inlines/` folder at the top level;
- `design-review`: `include/.../inlines/<name>-inlines.h`;
- `doxygen-review`: "`include/` (including `inlines/`)".

These are the IVe texts; the IIIe branches added for #1 describe
the IIIe layout, where there is no `inlines/` folder.

Fixed (not yet committed): the IVe texts say "the `inlines/` folders
under `include/`", and those that define the layout give the example
`include/micro-os-plus/<name>/inlines/<file>-inlines.h` (the layout of
`micro-test-plus-xpack`). `CLAUDE.md`, `review-common.md` (step 3 of
"Acting on an Item"), `consistency-check`, and `website-review`, which
also mentioned `inlines/` for µOS++ IIIe, have `isMicroOsPlusIII`
branches.

### 13. `rewrite-bash-to-javascript` contradicts the other skill (fixed)

`rewrite-bash-to-javascript`, lines 45–47, calls `process.exit(1)`;
`create-javascript-mjs` forbids `process.exit()`, and has `main()`
return the status, which is assigned to `process.exitCode`. Yet the
first skill says that it follows the second. The label "Ends and
sections" is also unclear.

Fixed (not yet committed): `rewrite-bash-to-javascript` returns the
status 1 up to `main()`, which assigns it to `process.exitCode`, and
refers to "Structure and exit status" in `create-javascript-mjs`. That
rule now forbids `process.exit()` on every path, including the error
paths, and gives the reason (it ends the process at once, and may
truncate the output still pending on a pipe, for example the last
error message). The label is now "Separator lines". The reference
scripts themselves do not follow the rule; see #25.

### 14. The `Date:` line of the reports has three formats (fixed)

- `review-common.md`: `<date and time>`, without backticks;
- `code-review`: `<YYYY-MM-DD HH:MM>`, with backticks around the
  branch and the commit;
- `design-review` and `consistency-check`: `<date>`.

Fixed (not yet committed): all the skills, those of `skills/_xpack/`
included, use
``Date: <YYYY-MM-DD HH:MM>, on branch `<branch>`, commit `<hash>`.``;
`review-common.md` shows it in a code block, and says that the reviews
of a website add the published version after a semicolon.

### 15. The report items are cited in two forms (fixed)

`consistency-check` writes `(CONSISTENCY-CHECK-2 #14)`;
`review-common.md` and `github-commit` write `DESIGN-REVIEW-3.md #12`,
with the `.md` extension.

Fixed (not yet committed): "Numbering" in `review-common.md` makes the
form with `.md` the rule, everywhere (reports, commit messages, and
GitHub issues), and says why: the file name keeps the item from being
mistaken for a GitHub issue. `consistency-check` (twice),
`website-review`, and `skills/_xpack/website-api-review/SKILL.md` use
it.

### 16. `design-review` uses an undefined tag (fixed)

`design-review`, lines 577–578, introduces a `[deprecated]` tag;
`review-common.md` defines only `[breaking]`, `[internal]`, and
`[confirmed]`.

Fixed (not yet committed): `review-common.md` defines **[deprecated]**
with the other tags (the skills that use it say where its items go),
and `design-review` refers to that definition, and lists the tag in the
explanation of the tags at the top of its report.

### 17. The summaries of new reports have counters always zero (fixed)

The summary templates of `design-review`, `consistency-check`, and
`website-api-review` start with
"(<open> open, <fixed> fixed, <withdrawn> withdrawn)"; a new report
never has fixed or withdrawn items.

Fixed (not yet committed): the summary of a new report gives only the
number of problems (`consistency-check` also the counts per section),
in `consistency-check`, `website-review`, and both versions (µOS++ and
xPack) of `design-review` and of `website-api-review`.
"Numbering" in `review-common.md` adds that, once items are marked, the
summary also gives the counts of the open, fixed, and withdrawn items.

### 18. The xPack Dev Tools `CLAUDE.md` omits the skills (withdrawn)

The "Reviews", "Git Commits", and "Issues" sections of
`CLAUDE-liquid.md` are skipped for `xpack-dev-tools` (line 214), but
the `github-commit` and `create-github-issue` skills are still
generated for these projects, and nothing points to them.

Withdrawn: the premise is wrong. `generate-top-commons.mjs` (line 456)
skips the whole `.github/skills/` folder for the xPack Dev Tools
projects, so they have no skills, and `CLAUDE.md` is right not to point
to any.

## Language and Smaller Defects

### 19. Grammar and spelling (fixed)

- `project-defaults.md`, lines 140–142: "the files with a
  `DO NOT EDIT!` header and are not to be editted directly, but via
  their templates" has broken grammar, the typo "editted", and no final
  full stop.
- Missing Oxford commas:
  - `create-github-issue`, line 19 ("open, create or file");
  - `doxygen-review`, line 19 ("update or fix");
  - `code-review`, line 135 ("or similar");
  - `xcdl`, line 19 ("compiler/linker option or a dependency").
- `xcdl`, line 93: "project specific" should be "project-specific".

Fixed (not yet committed): the sentence of `project-defaults.md` reads
"the files with a `DO NOT EDIT!` header are not edited directly, but
through their templates."; the four Oxford commas are added (the
`xcdl` one as "a compiler or linker option, or a dependency"); and
"project-specific" is hyphenated.

### 20. The wording of the µOS++ part of `CLAUDE.md` (fixed)

- "Code Style" cites Prettier for C and C++.
- "Documentation" uses "properties", which is not a C++ term for
  members.
- The bullets alternate between ending with a full stop and without.
- "Includes order" and "Compiler pragmas" are in sentence case; the
  other headings are in title case.
- "Brace … by separator lines" should be "Enclose … between separator
  lines".
- "the inline definitions in the `inlines` folder" is wrong for IIIe
  (fixed with #12).

Fixed (not yet committed): "Code Style" names
`maintenance/config/.clang-format` and no longer Prettier, and gives an
example of nested namespaces (`os::rtos` for IIIe); "Documentation"
says "member functions, data members"; the headings are "Includes
Order" and "Compiler Pragmas"; "Enclose … between separator lines"
replaces "Brace … by separator lines"; the long lines are rewrapped.
Every bullet of the file that is a sentence now ends with a full stop,
including those of "Language and Tone", which are common to all the
projects; the folder descriptions start in lower case after the colon.

### 21. The xPack part of `CLAUDE.md` (fixed)

Outside the main scope, but visible in the generated files
(`CLAUDE-liquid.md`, lines 54–79):

- the typos "documnent" and "ESlint";
- trailing spaces on lines 58, 73, 74, 76, and 77;
- the lower case "inside html lists".

Fixed (not yet committed): the typos are corrected ("document",
"ESLint"), the trailing spaces and the double spaces removed, "HTML",
"Markdown", and "Prettier" are capitalised, the bullets start with a
capital letter and end with a full stop, and the lines longer than 80
characters are rewrapped. The `@throws` bullet no longer repeats the
placement of the description, which the next bullet gives. The folder
descriptions of the xPack Dev Tools part are corrected in the same way
("patches, etc" is now "the patches, and the other build resources").

### 22. The rule against `find /` is rendered only for µOS++ (fixed)

`CLAUDE-liquid.md`, line 175: the rule applies to every project.

Fixed (not yet committed): the rule is now the last bullet of
"General", which every project receives, in place of the paragraph in
the µOS++ "Folder Structure" section.

### 23. Broken line wraps (fixed)

- `doxygen-review`, lines 237–238 ("justified" / "(for example").
- `templates/first-time/.claude/skills/project-liquid.md` breaks
  "Review Documents" across two lines.

Fixed (not yet committed): both paragraphs are rewrapped.

### 24. Smaller mismatches (fixed)

- The "Probes" default of `project-defaults.md` never creates `$P`
  (it needs `mkdir -p "$P"`), and does not say where `p1.cpp` comes
  from.
- `project-defaults.md`: the bullet on `xcdl-test.jsonc` and
  `tests/sources` assumes the IVe layout; in IIIe, the test sources are
  in a separate package. The generic `DO NOT EDIT` bullet duplicates
  the µOS++ bullets.
- `code-review`, line 270, says "Do not fix the issues", meaning the
  report items; "Naming GitHub Issues" in `review-common.md` forbids
  calling an item an "issue". Line 56 has no exception for macros.
- `consistency-check` excludes `website/` from its scope (line 36),
  but its xPack branch then checks `website/docs/` (lines 120–123).
- The isCpp branch of `skills/website-api-review/common.md` (lines
  180–183) does not follow "Acting on an Item" of
  `review-common.md`, unlike the xPack branch.
- `doxygen-review`: "clang" should be "Clang".

Fixed (not yet committed):

- the "Probes" default creates `$P` and says that the probe program
  `p1.cpp` is written there first;
- "Generated Files" in `project-defaults.md` no longer lists
  `xcdl-test.jsonc`, the `build-helper` platform files, or
  `generate-tests-commons` for IIIe, and the generic `DO NOT EDIT`
  bullet is rendered only where the µOS++ bullets are not (xPack);
- `code-review` says "Do not fix the items", and states that macros are
  in upper case (the `snake_case` rule did not allow for them);
- `consistency-check` says that, outside µOS++, only the facts listed
  under "Website" are checked in `website/`, and names `website-review`
  only when the project has a website;
- the µOS++ branch of `website-api-review/common.md` refers to "Acting
  on an Item", as the xPack branch does;
- `doxygen-review`: "Clang".

## Found While Fixing

### 25. The reference scripts call `process.exit()` (fixed)

`create-javascript-mjs` tells to follow the existing scripts
(`jsonc-format.mjs`, `xcdl-export.mjs`, or `update-changelog.mjs`), and
requires a `main()` that returns the status, assigned to
`process.exitCode`. The templates of these scripts in
`templates/common/maintenance/scripts/` have no `main()`, and call
`process.exit()` at the top level: `jsonc-format` once,
`update-changelog` three times, and `xcdl-export` eight times; so do
`clang-format` and `cmake-format` (twice each), and the four scripts of
the µOS++ skills (`check-headers` three times, `check-doxygen-merged`
twice, `strip-comments` and `check-doxygen-style` once each). An agent
that imitates them breaks the rule. The generator in
`maintenance/scripts/` (15 calls) is outside the templates, but is
described by the same skill in `CLAUDE.md`.

Fixed (not yet committed): the nine templates now have a `main()` that
returns the status, which is assigned to `process.exitCode`; none calls
`process.exit()`. The status is 0 on success, 1 for invalid arguments
and for expected errors (in `xcdl-export`, an `ExpectedError` thrown by
the helper functions), and 2 for unexpected exceptions and for a tool
that cannot be run. The external formatters run with `spawnSync` and
`stdio: 'inherit'`, and their status is propagated. Each script prints
`'<command line>' done` as its last line (on stderr for
`update-changelog --dry-run`, whose stdout carries the file). The
scripts were rendered and run in a scratch folder: the success, usage,
and failure paths of all of them, except the formatting run of
`clang-format`, which is not installed on the machine used. The
generator scripts, which are not templates, are item #26.

### 26. The generator calls `process.exit()` (fixed)

`maintenance/scripts/generate-top-commons.mjs` (4 calls) and
`scripts-helper.mjs` (11 calls) have the same defect as #25: the
helper functions exit the process from deep inside, and the main flow
of the generator is at the top level of the module, without a `main()`.

Fixed (not yet committed): `scripts-helper.mjs` exports an
`ExpectedError`, which replaces all 11 calls (the messages are kept;
the silent exit for a blog post that contains Liquid markers now names
the file, and the JSON parsing error now carries only the message of
the exception, not the whole object). `generate-top-commons.mjs` has
a `main()` that returns the status, which is assigned to
`process.exitCode`: 1 for `ExpectedError` and for an unsupported
configuration, 2 for any other exception. The `'<command line>' done`
message was already printed, and now it is the last line of `main()`.
The generator was run in a scratch copy of the rtos project, linked as
`node_modules/@xpack/npm-packages-helper`: without options (status 1),
in a repository without branches (1), without `package.json` (1), and
with `--micro-os-plus-iii`, with and without `--dry-run` (0).
