# Templates Review 2

Date: 2026-12-09 13:55, on branch `master`, commit `91921a5`, with the
uncommitted fixes of `TEMPLATES-REVIEW-1.md`.

## Scope

The same templates as `TEMPLATES-REVIEW-1.md`:

- `templates/common/CLAUDE-liquid.md`;
- `templates/common/.github/copilot-instructions-liquid.md`;
- `templates/common/.github/skills/` (the files at the root, and the
  `_micro-os-plus` folder, with its scripts);
- `templates/first-time/.claude/project-liquid.md` and
  `templates/first-time/.claude/skills/project-liquid.md`.

The `_xpack` and `_xpack-dev-tools` folders are not reviewed.

Method: the templates were rendered with the real context of two
projects, `rtos` (`--micro-os-plus-iii`) and `helpers/tests`
(`--micro-os-plus`), and the rendered text was read and checked against
those projects: the commands were run, the paths and the conventions
were compared with the code, and the scripts were run on the `rtos`
sources. The findings of `TEMPLATES-REVIEW-1.md` are not repeated.

In this report, `skills/` stands for
`templates/common/.github/skills/`, and the `-liquid` suffix of the
file names is omitted.

## Summary

18 items.

The most serious are #1 (a command that fails, named in seven
templates; fixed), #10 and #11 (the review scripts report hundreds of false
problems on the IIIe code), and #12 (two rules of "Acting on an Item"
that cannot both be followed). The suggested order of work: #1 to #6
(wrong commands and facts), #10 and #11 (scripts), #7 to #9 (rules that
contradict the code), #12 to #14 (consistency), then #15 to #17 (text),
and #18 in the `rtos` project.

## Wrong Commands and Facts

### 1. The top-level scripts are npm scripts, not xpm actions (fixed)

The templates tell to run `xpm run xcdl-export` in five places:
`CLAUDE.md` ("Folder Structure"), `skills/project-defaults.md`
("Generated Files"), and the `code-review` ("Folder structure"),
`design-review` ("File layout"), and `xcdl` ("Current Status") skills
of `skills/_micro-os-plus/`. In `rtos`, `xcdl-export` is in `scripts`,
not in `xpack.actions`, and the command fails:

```console
$ xpm run xcdl-export
error: action "xcdl-export" not found, check the "xpack.actions" property in package.json
```

The same confusion is in `skills/create-javascript-mjs/SKILL.md`, whose
"Wiring" section says to add the action under `xpack.actions`, with the
example `"jsonc-format": "node maintenance/scripts/jsonc-format.mjs"`,
which is an npm script in every project, and whose "Verify" section,
like that of `skills/rewrite-bash-to-javascript/SKILL.md`, says to run
`xpm run <action>`.

Proposed change: write `npm run xcdl-export`; in the two script skills,
say that the scripts of the top folder are npm scripts (`scripts`, run
with `npm run`), and that those of `tests/package.json` are xpm actions
(`xpack.actions`, run with `xpm run`).

Fixed (not yet committed): the seven templates write
`npm run xcdl-export`; the `xcdl` skill also says that the top-level
script is an npm script; `project-defaults.md` and the `xcdl` skill
give the tests command (`xpm run xcdl-export -C tests`) only for IVe
projects with a tests folder (`rtos/tests` has no such action); the two
script skills describe the `scripts` of the top-level `package.json`,
and the `xpack.actions` of `tests/package.json` only where the project
has a tests folder, and verify with `npm run <script>`, or with
`xpm run <action> -C tests`. Rendered for `rtos` (IIIe) and for
`helpers/tests` (IVe), with no line over 80 characters added.

Note: the IVe projects `diag-trace-xpack`, `micro-test-plus-xpack`, and
`utils-lists-xpack` still have `xcdl-export` in the top-level
`xpack.actions`, an older layout; the template, and so the next
regeneration, makes it an npm script.

### 2. The default probe of `project-defaults.md` cannot work for IIIe (fixed)

"Probes" in `skills/project-defaults.md` compiles `src/*.cpp` with
`-Iinclude` and no other dependency. In the IIIe projects the sources
are in `src/<component>/` (there is no `src/*.cpp` in `rtos`), and they
need a port, `<cmsis-plus/os-app-config.h>`, and the platform files,
as the cross-compilation paragraph of the `design-review` skill already
says. `rtos` overrides the default in its `project.md`, but every other
IIIe project (the ports) gets a recipe that fails.

Proposed change: for IIIe, replace the recipe with the method that
works: compile the probe with the flags of a test build, taken from its
`compile_commands.json`, and link it with the objects of that build;
or say that the method must be given under "Probes" in `project.md`.

Fixed (not yet committed): for IIIe, the "Probes" section of
`project-defaults.md` now says that the sources cannot be compiled
alone, and gives the method (the flags of a test of an existing test
build folder, linked with its objects, except those of the test
itself); the exact command is left to "Probes" in `project.md`, as
`rtos` does. The IVe recipe is unchanged. Rendered for `rtos` and for
`helpers/tests`.

### 3. The `xcdl` skill describes files that `rtos` does not have (fixed)

`skills/_micro-os-plus/xcdl/SKILL.md` mentions `xcdl-test.jsonc` and
says that the files of the tests are generated by
`tests/scripts/xcdl-export.mjs` whenever the project has a
`tests/package.json`. `rtos` has a `tests/package.json`, but neither
the script nor any `xcdl-test.jsonc`: the IIIe test sources, with their
`xcdl-test.jsonc` files, are in the separate `tests/sources` project,
which exports them with its own `maintenance/scripts/xcdl-export.mjs`.
The rendered skill therefore names a script that does not exist, in its
description, "When to Use", "Current Status", "Manual edits", and
"Properties".

Proposed change: condition the `xcdl-test.jsonc` text on the presence
of such files (a new context flag), not on `hasFolderTestsPackage`.

Fixed (not yet committed): a new context flag, `hasXcdlTests`
(`scripts-helper.mjs`, documented in `README.md`), is true when
`tests/scripts/xcdl-export.mjs` exists. The `xcdl` skill (description,
"When to Use", "Current Status", "Manual edits", and "Properties") and
the generated-files list of `project-defaults.md` use it, in place of
`hasFolderTestsPackage`. Rendered for `rtos`, which no longer names the
tests exporter, and for `diag-trace-xpack` (IVe), which keeps it.

### 4. `CLAUDE.md` gives test commands to µOS++ projects without tests (fixed)

In `CLAUDE.md`, the "Testing" section of µOS++, and the `/src`,
`/include`, and `/tests` entries of "Folder Structure", are not
conditional. For `helpers/tests` (`build-helper`), which has no
`tests/package.json`, no `src/`, and no `include/`, `CLAUDE.md` says to
run `xpm run test -C tests`, while its `project-defaults.md` says "The
project has no tests."

Proposed change: condition the "Testing" section on
`hasFolderTestsPackage`, and the folder entries on the folders that
exist.

Fixed (not yet committed): "Testing" is conditional on
`hasFolderTestsPackage`, and says "The project has no tests." otherwise,
as `project-defaults.md` does. The `/src`, `/include`, and `/tests`
entries of "Folder Structure" depend on the new flags `hasFolderSrc` and
`hasFolderInclude` (`scripts-helper.mjs`, documented in `README.md`) and
on `hasFolderTestsPackage`; the `/website` entry moved into the same
list. Rendered for `rtos`, `helpers/tests`, and `diag-trace-xpack`.

### 5. The `website-api-review` skill is named where it is not generated (fixed)

For µOS++, the generator creates `website-api-review` only when the
project has both a `website/package.json` and `useDoxygen`
(`generate-top-commons.mjs`, the two `skipFolderPrefixes` conditions).
The templates name it when `useDoxygen` alone is set: `CLAUDE.md`
("Reviews"), `skills/README.md` ("The Skills of the Template"), and
`skills/review-common.md` (the list of the readers, and the table of
the report files). A µOS++ project with Doxygen and no website gets
references to a skill that does not exist.

Also, the `/website` entry of "Folder Structure" in `CLAUDE.md` tests
`topConfig.hasWebsite`, while the skills test `hasFolderWebsitePackage`.

Proposed change: use the condition of the generator
(`hasFolderWebsitePackage and topConfig.useDoxygen`) in the four
places, and one property for the website in `CLAUDE.md`.

Fixed (not yet committed): one new context flag, `hasWebsiteApiReview`
(`scripts-helper.mjs`, documented in `README.md`), true for a µOS++
project with a website and `useDoxygen`, and for an xPack project with
a website and TypeScript. The generator skips the skill with it, and
`CLAUDE.md`, `skills/README.md` (which no longer has its local
`hasWar`), `review-common.md`, and the `design-review` and
`website-review` skills name the skill with it. The `/website` entry of
`CLAUDE.md` now tests `hasFolderWebsitePackage`, like the skills.
Rendered for `rtos` (no website, no mention), `utils-lists-xpack`
(website and Doxygen, named), and `micro-test-plus-xpack`.

### 6. The Doxygen folder is fixed to `website/doxygen/` (fixed)

`skills/_micro-os-plus/doxygen-review/SKILL.md` ("Step 1") and
`skills/_micro-os-plus/website-api-review/SKILL.md` assume the Doxygen
configuration in `website/doxygen/`. The IIIe RTOS keeps it in
`doxygen/` (`config-common.doxyfile`, `config.doxyfile`), so the
rendered skill says "The project has no Doxygen configuration", and
skips two of the three checks; `rtos` had to override "Step 1" in its
`doxygen-review/project.md`.

Proposed change: make the folder and the file of the configuration a
project fact (for example a "Doxygen" heading in
`project-defaults.md`, or a `topConfig` property), with
`website/doxygen/config.doxyfile` as the default.

Fixed (not yet committed): two new context values
(`scripts-helper.mjs`, documented in `README.md`): `doxygenFolder`
(`website/doxygen`, or `doxygen` when only that folder has a
`config.doxyfile` or `config-common.doxyfile`), and `hasDoxygenConfig`
(`useDoxygen`, or such a file in that folder). The `doxygen-review`
skill uses them, so `rtos` now gets the three checks, run from
`doxygen/`. The `website-api-review` and `website-review` skills are
unchanged: they are generated only for projects with a website, where
the configuration is in `website/doxygen/` by construction. The
`rtos` override of "Step 1" is still needed for the details that are
specific to it (`config-common.doxyfile`, `FILE_PATTERNS += *.dox`).
Rendered for `rtos`, `micro-test-plus-xpack`, and `utils-lists-xpack`.

## Rules That Contradict the IIIe Code

### 7. The line limit is 79 characters, not 80 (fixed)

The `code-review` ("Naming and style") and `design-review` ("Layout")
skills allow 80 characters ("No lines exceed 80 characters"). The
`.clang-format` of the projects is based on the GNU style, whose
`ColumnLimit` is 79 (confirmed with `clang-format --dump-config` in
`rtos`); `CLAUDE.md` ("below 80"), the `doxygen-review` skill ("shorter
than 80"), and `check-doxygen-style.mjs` (`maxLineLength = 79`) agree
with it. A line of 80 characters passes the two reviews, and fails the
formatting check that the same skills run.

Proposed change: write "at most 79 characters (the `ColumnLimit` of
`.clang-format`)" in both skills.

Fixed (not yet committed): both skills say "no line is longer than 79
characters (the `ColumnLimit` of `.clang-format`)". The other
statements ("below 80", "shorter than 80") already mean 79, and the
`_xpack` skills, whose projects use Prettier, are unchanged.

### 8. "Setters return `void`" contradicts the IIIe API (fixed)

The `design-review` skill ("Naming and consistency", "Accessors")
requires that setters return `void`. In IIIe the setters that can fail
return `result_t`, for example `thread::priority (priority_t prio)`
(`include/cmsis-plus/rtos/os-thread.h`, lines 1175 to 1176). The
"Restrictions" of the `rtos` `design-review/project.md` say that errors
are reported as `result_t`, which covers the case only by implication,
and the ports, which follow the same conventions, get a rule that
reports their setters as problems, and proposes breaking changes.

Proposed change: for IIIe, state that a setter that can fail returns
`result_t`.

Fixed (not yet committed): for IIIe, the rule says that setters return
`void`, or `result_t` when they can fail, never the object (no
chaining); the IVe text is unchanged. The "Restrictions" of the `rtos`
`design-review/project.md` say only that errors are reported as
`result_t` values, in general, and are kept. Rendered for `rtos` and for
`micro-test-plus-xpack` (IVe).

### 9. The naming rule does not cover the template parameters

The `code-review` and `design-review` skills require `snake_case` for
all identifiers, types included. The IIIe template parameters are
written `T`, `A`, `R`, `Allocator`, and `Lock_T` (in `rtos/include/`,
290 occurrences of `template <typename T`, 13 of
`template <typename Allocator`, and 13 of `template <class Lock_T`),
and no `project.md` of `rtos` mentions them; a review reports them all.

Proposed change: state the convention of the template parameters in
the two skills; the maintainer must decide which one it is (the single
capitals and the `CamelCase` names, the `_T` suffix, or both).

### 10. `check-headers.mjs` compiles `os-inlines.h` alone (fixed)

For IVe, `skills/_micro-os-plus/design-review/scripts/check-headers.mjs`
skips the `inlines/` folders, whose headers are not meant to be
included alone. For IIIe, the inline definitions shared by several
headers are in `*-inlines.h` headers, which are not skipped.
`os-inlines.h` is the tail of `os.h` (included by it, after the other
headers), and fails alone:

```console
FAILED  cmsis-plus/rtos/os-inlines.h (12 errors)
        .../os-inlines.h:43:7: error: use of undeclared identifier 'object_named_system'
```

(with the flags of `synthetic-posix-cmake-clang-debug`, as given by the
`design-review/project.md` of `rtos`). Every run reports this false
failure. The other failures of that run (`os-condvar.h`, `os-memory.h`,
and others) are genuine, and belong to a review of `rtos`.

Proposed change: for IIIe, skip the `*-inlines.h` headers, as the
`inlines/` folders are skipped for IVe, and update the comments of the
script and the text of the skill.

Fixed (not yet committed): the script skips every `*-inlines.h` file, in
addition to the `inlines/` folders (the same for IVe, where the files
are in those folders); its comments and the text of the skill say so.
Tested in `rtos` with the flags of `synthetic-posix-cmake-clang-debug`
(folder `cmsis-plus/rtos`): `os-inlines.h` is no longer listed, 19
headers are checked, and the 11 failures are the genuine ones.

### 11. `check-doxygen-style.mjs` reports IIIe definitions (fixed)

`skills/_micro-os-plus/doxygen-review/scripts/check-doxygen-style.mjs`
reports "declaration comment without @brief" for every comment block
without `@brief` in a file under `include/` that is not in an
`inlines/` folder. In IIIe, the inline definitions are at the end of
the header that declares them, and their comments carry only the
`@details`, as the rules require. On `rtos`, the script reports 684
such problems in `include/`; in `os-thread.h`, 40 of its 85 reports
are after the `// ===== Inline & template implementations` line (line
1946), all of them definition comments.

Proposed change: for IIIe, treat the blocks after that separator line
(or the blocks that start with `@details`) as definition comments.

Fixed (not yet committed): the script treats the comments after the
`// ===== Inline & template implementations` line as definitions, which
need no `@brief`; the line is in the headers of `rtos` that have inline
definitions. A second false positive, found on the way, was fixed too:
the `@cond` and `@endcond` blocks (for example at the top of
`os-thread.h`) are not declarations. On `rtos/include`, the reports
"declaration comment without @brief" fall from 684 to 31 (in
`os-thread.h`, from 85 to 9); the ones that remain are genuine, for
example the enumerators of `os-thread.h` and the `blocks()` comment of
`block-device.h`. Tested with the script rendered for `rtos`.

## Consistency of the Rules

### 12. "Acting on an Item" forbids what it requires (fixed)

In `skills/review-common.md`, step 1 says "do not start a new fix on
top of uncommitted changes", and step 8 says to leave the report
uncommitted, for the user to commit "after one fix, or once after
several". After the first fix the report is an uncommitted change, so
the second fix cannot start. `skills/github-commit/SKILL.md` repeats
step 1 ("Do not start the next fix while this one is uncommitted").

Proposed change: exclude the review reports, and the other documents
that the user leaves uncommitted on purpose, from step 1 and from the
sentence of `github-commit`.

Fixed (not yet committed): step 1 of `review-common.md` concerns the
uncommitted changes "to the code", and says that the review reports,
which step 8 leaves for the user to commit, are not such changes; the
sentence of `github-commit` has the same exception, with a reference
to step 8. Only the review reports are named as exceptions: the other
documents that the user leaves uncommitted are covered by "to the
code".

### 13. `doxygen-review` does not read `review-common.md` (fixed)

`skills/review-common.md` names `doxygen-review` among the review
skills that read it, but `skills/_micro-os-plus/doxygen-review/SKILL.md`
reads only the project facts, writes no report, and numbers nothing;
the rules of `review-common.md` that could apply to it (the probes, the
naming of the GitHub issues) are not reached.

Proposed change: either remove `doxygen-review` from the list, or add
to the skill the instruction to read the sections of
`review-common.md` that apply to it.

Fixed (not yet committed), with the first solution: `doxygen-review`
fixes the comments and summarises the result for the user, with no
numbered report, so `review-common.md` no longer lists it among its
readers, and says in a short paragraph that the skill does not read it.

### 14. The scripts break the `create-javascript-mjs` rules (fixed)

The skill tells to follow the existing scripts, and sets rules that
they break:

- "Script location: ... never rely on the current folder": the
  formatter scripts (`jsonc-format`, `clang-format`, `cmake-format`)
  search and configure relative to the current folder (for example
  `--style=file:maintenance/config/.clang-format`), and the generators
  use `process.argv[1]`, on purpose, to keep the path of the link;
- "Imports: Node built-ins first, then npm packages":
  `jsonc-format.mjs` imports `jsonc-parser` first, and only
  `update-changelog.mjs` uses the `node:` prefix;
- "arrow functions instead of the `function` keyword":
  `strip-comments.mjs`, `check-doxygen-merged.mjs`, and
  `check-doxygen-style.mjs` declare their functions with `function`.

An agent that imitates the scripts breaks the rules, and one that
follows the rules writes scripts unlike the others.

Proposed change: state that the top-level scripts run from the
project root (as the npm scripts do), and make the scripts follow the
other two rules (or relax the rules).

Fixed (not yet committed), with a mix of both: the skill now states
that the scripts run from the project root by an npm script take their
files relative to the current folder (the rule "never rely on the
current folder" applies to the files beside the script), and that the
built-in modules are imported by their plain names, without `node:`.
`update-changelog` dropped the `node:` prefix; `jsonc-format`,
`clang-format`, and `cmake-format` import the built-in modules first;
and `strip-comments`, `check-doxygen-merged`, and `check-doxygen-style`
declare their functions as arrow functions. Run in `rtos`, rendered:
the style check, `strip-comments`
(one file), the merged check (an empty XML folder), and the usage and
`--skip` paths of the formatters. The merged check was not run on real
Doxygen XML, which is not available in `rtos`. The generators
(`generate-top-commons.mjs`, `scripts-helper.mjs`) use their own
imports and were not changed. The four generated formatter and
changelog scripts of `helpers/tests` were updated to match the
templates (the rendered files and the committed ones have no
difference).

## Text and Formatting

### 15. Broken line wraps and long lines (fixed)

The rendering leaves the line breaks of the substituted text in place:

- `skills/review-common.md`: "Judging Findings" (`the project facts;`,
  `` `[[deprecated]]` (for example ``), "Report Files" (twice);
- `skills/project-defaults.md`: "Breaking Changes" (`- The public API
  (the`);
- `skills/_micro-os-plus/design-review/SKILL.md`: "A Fresh Review Each
  Time", "Using the API as a Newcomer" (`the earlier reports. Every`),
  "File layout" (`the same`), and the `Summary:` line of the report
  template (over 80 characters);
- `skills/_micro-os-plus/doxygen-review/SKILL.md`: "Step 2" (`and the
  code`), "Step 4", step 3;
- `skills/_micro-os-plus/code-review/SKILL.md`: "Tests";
- `skills/consistency-check/SKILL.md`: "Scope", "Generated and Special
  Files";
- `skills/github-commit/SKILL.md`: "Review Documents" (twice);
- `skills/create-github-issue/SKILL.md`: "Body", item 1.

Lines over 80 characters outside the code blocks:
`skills/_micro-os-plus/website-api-review/SKILL.md` lines 67 and 201,
`skills/_micro-os-plus/xcdl/SKILL.md` line 46 (116 characters for IVe),
and `skills/website-review/SKILL.md` lines 53 and 234 (123 for IVe).
In a code block, the separator line added to the example of
`skills/create-javascript-mjs/SKILL.md` while fixing
`TEMPLATES-REVIEW-1.md` #25 is 81 characters long: it is the separator
of the scripts (79 characters), indented by two spaces.

Proposed change: rewrap the paragraphs around the Liquid tags, and
shorten the separator of the example by two dashes.

Fixed (not yet committed): the paragraphs of the places listed above
were rewrapped, with the line break after the Liquid tag instead of
before it; so were the paragraphs that my fixes of #1 to #14 had joined
or broken the same way (`xcdl`, `website-review`, and the skill that
converts bash scripts, among others). The separator of the example is now 79
characters. The skills and `CLAUDE.md` were rendered for `rtos`
(IIIe), `micro-test-plus-xpack`, `utils-lists-xpack`, and
`helpers/tests` (IVe), and checked with a script (not part of the
templates) for lines over 80 characters outside the code blocks and the
tables: the only ones left are the `sitemap.xml` link URLs of
`website-review` and `website-api-review`, which cannot be wrapped. The
check for short lines that could have taken the next word is only
approximate, so some uneven wraps in unchanged text may remain.

### 16. Traces of IVe in the IIIe rendering (fixed)

- `design-review`: the description says "(headers, inlines, and
  `src/` ...)"; the examples `class suite&` and `enum verbosity` are
  those of µTest++;
- `doxygen-review`: the exception for the "Rejects ..." overloads with
  `requires` clauses, and the examples of "Step 2" (symbols, colours,
  a comparator object, "across all test cases and folders"), are those
  of µTest++;
- the comments of `check-headers.mjs`, `check-doxygen-merged.mjs`, and
  `check-doxygen-style.mjs` mention only the `inlines/` folders, and
  that of `strip-comments.mjs` gives the example
  `include/micro-os-plus/<name>.h`.

None of them gives a wrong instruction, but each makes the IIIe
rendering read as written for another project.

Proposed change: add `isMicroOsPlusIII` branches, or neutral examples.

Fixed (not yet committed): the description of `design-review` says
"headers and src/" for IIIe; its elaborated-specifier example is
neutral (`class name&`, `enum name`) for both editions; the exception
for the "Rejects ..." overloads of `doxygen-review` is generated only
for IVe, and its examples of "Step 2" (a unit, a type, or an output
format; a handle; the padding phrases) are neutral; the comment of
`check-doxygen-merged.mjs` names the end of the header, the `inlines/`
folders, and `src/`; the example of `strip-comments.mjs` is
`include/<path>/<name>.h`. The comments of `check-headers.mjs` and
`check-doxygen-style.mjs` already name both layouts since #10 and #11.
Rendered for `rtos` (no µTest++ terms left in the four files) and for
`micro-test-plus-xpack` (the exception is kept).

### 17. Smaller mismatches (fixed)

- `design-review`, "Related skills": the last item ends with a
  semicolon.
- The documentation rules name the entities differently: `CLAUDE.md`
  "member functions, data members", `code-review` "method, property",
  `doxygen-review` "method, data member"; C++ has member functions and
  data members.
- The examples of the report items write the tags differently from the
  rules: `[internal] **[confirmed]**` in `code-review`, `design-review`,
  and `github-commit`, while `review-common.md` writes all of them in
  bold.

Fixed (not yet committed):

- the last item of "Related skills" ends with a full stop, whichever
  the website skills present;
- the C++ documentation rules say "class, member function, data
  member" in `code-review` and `doxygen-review` (the TypeScript text of
  `CLAUDE.md`, which says "methods, properties", is correct for its
  language and unchanged);
- the examples of the report items write the tags in bold, as
  `review-common.md` does, in `code-review`, `design-review`, and
  `github-commit`, and also in the `_xpack` copies of the first two;
  the alternative `[breaking|internal]` of the `design-review` example
  became `**[breaking]**`, since the legend explains the other tag.

Rendered for `rtos`, `micro-test-plus-xpack`, and `helpers/tests`; the
`_xpack` copies were edited but not rendered, since no TypeScript
project was rendered in this session.

## Outside the Templates

### 18. The repository URL of `rtos` names the old repository (fixed)

The `package.json` of `rtos` gives
`https://github.com/micro-os-plus/micro-os-plus-iii` (in `repository`,
`homepage`, and `bugs`); the repository is now
`micro-os-plus/micro-os-plus-iii-rtos-xpack`. The templates take the
name from this URL, so the `gh` commands of the `github-commit` and
`create-github-issue` skills name the old repository, and work only
through the redirection of GitHub.

Proposed change: update the three URLs in `rtos/package.json`, in a
commit of `rtos`, and regenerate its top commons.

Fixed (not yet committed, in the `rtos` submodule): the three URLs of
`rtos/package.json` (`repository`, `homepage`, and `bugs`) name
`micro-os-plus-iii-rtos-xpack`; the package name
`@micro-os-plus/micro-os-plus-iii` is unchanged. Rendered with the new
URLs, the `github-commit` and `create-github-issue` skills name
`micro-os-plus/micro-os-plus-iii-rtos-xpack` in their `gh` commands. The
top commons of `rtos` were not regenerated: they change with all the
template fixes of this report, and are regenerated once, after the
templates are committed.
