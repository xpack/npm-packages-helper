# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code)
when working with code in this repository.
It includes the rules common to all projects; the project-specific
rules are in `.claude/project.md`:

@.claude/project.md

<!--
DO NOT EDIT! Automatically generated from template file:
{{ fromFilePath }}.
-->

## Project Overview

This is the **{{topConfig.descriptiveName}}** project, part of
{%- if githubProjectOrganization == 'xpack' %}
the xPack Reproducible Build Framework.
{%- elsif githubProjectOrganization == 'xpack-dev-tools' %}
the xPack Binary Development Tools.
{%- elsif githubProjectOrganization == 'micro-os-plus' %}
µOS++.
{%- elsif githubProjectOrganization == 'xpack-3rd-party' %}
the xPack Reproducible Build Framework; it republishes third-party
content as an xPack.
{%- endif %}

## General

- Avoid sycophantic behaviour; for all conversation, never soften criticism
  to protect the person's ego.
- If something has a flaw, say so directly.
- When the meaning of a question is uncertain, say so and ask questions
  rather than guess.
- When multiple valid answers are possible, say so and ask questions to
  identify the most appropriate one, rather than assuming a single
  correct answer.
- This applies to every response.
- Avoid running `find /` commands that search the entire filesystem, as
  this always times out.

## Language and Tone

- Use British English spelling and grammar (e.g., "behaviour", "colour",
  "organise", "analyse", "favour", "initialise", etc.).
- Maintain a professional and formal tone in all generated content.
- Avoid colloquialisms, slang, or informal expressions.
- Avoid humour, jokes, or casual remarks.
- Use clear, precise, and professional language appropriate for technical
  documentation.
- Avoid contractions (e.g., use "do not" instead of "don't").
- Use the Oxford comma in lists for clarity.
- Maintain consistency in terminology throughout the codebase.
- Prefer "folder" to "directory".

{%- if githubProjectOrganization == 'xpack' %}

## TypeScript Code Style

- Follow the existing ESLint TypeScript conventions (the rules defined
  by the `typescript-eslint` and Prettier projects).
- Use consistent formatting and naming conventions, based on the
  Prettier and ESLint configurations.
- For TypeScript and JavaScript, the naming convention is camelCase.

## Documentation

- Add comprehensive TSDoc comments accepted by API Extractor.
- Document all classes, methods, properties, parameters, and return
  types.
- Document private and protected members as well.
- Keep the line length below 80 characters.
- If the code already includes documentation, review and possibly
  improve it.
- Preserve the `// eslint-disable-next-line` comments when present.
- Use `@remarks` for additional detailed notes or explanations within
  TSDoc comments; place it after the summary and before any tags.
- Use `@param` and `@returns` tags appropriately in TSDoc comments;
  place the `@param` tags immediately after the summary and before
  `@returns`.
- Use `@throws {@link ExceptionName}` for exceptions, and place these
  tags after `@returns`.
- Precede the `@throws` tags with an empty line, and place the
  description on the next line.
- Do not document the exceptions thrown by assertions.
- Do not add `@public` or `@internal` tags.
- When writing lists in TSDoc `@remarks` comments, use the HTML `<ol>`
  and `<li>` tags for ordered lists, and the `<ul>` and `<li>` tags for
  unordered lists.
- Inside HTML lists, do not use the Markdown syntax for bold or
  italics; use the `<b>` and `<i>` HTML tags instead.
- Inside HTML lists, do not use the Markdown syntax for code; use the
  `<code>` HTML tags instead.
- Inside HTML lists, do not use the `{@link name}` syntax for links;
  use the `<code>` HTML tags instead.
- Outside HTML lists, use the Markdown syntax for code (`code`) and
  links (`{@link name}`).
- In the `@remarks` section, first explain why the method or property
  is useful, then explain how to use it, and finally provide any
  additional notes or details.

## Folder Structure

- `/src`: contains the TypeScript source code.
- `/tests`: contains the test suites and test cases.
- `/templates`: contains any template files used for code generation
  or project scaffolding.

{%- elsif githubProjectOrganization == 'xpack-dev-tools' %}

{%- unless topConfig.isWebDeployOnly %}

## Folder Structure

{% if isXpackBinary -%}
- `/build-assets`: contains the build scripts, the patches, and the
  other build resources.
{%- endif %}
- `/website`: contains the Docusaurus website of the project.
{%- endunless %}

{%- elsif githubProjectOrganization == 'micro-os-plus' %}

## Code Style

- Follow the existing C++ code style, with the formatting defined in
  `maintenance/config/.clang-format`.
- Use consistent naming conventions; for C and C++, the naming
  convention is snake_case.
- For C++, write nested namespaces on the same line (for example
  `namespace {% if isMicroOsPlusIII %}os::rtos{% else %}micro_os_plus::micro_test_plus{% endif %}`).

## Includes Order

- Project-specific headers.
- µOS++ headers.
- Third-party library headers.
- Standard library headers.
- Use alphabetical order within each group.
- Separate each group with a blank line.
- Enclose the whole group of includes between separator lines.

## Compiler Pragmas

When needed to silence warnings, use separate groups of pragmas for
each compiler.

Always use `__GNUC__` guards, and, if necessary, `__clang__` guards to apply
compiler-specific pragmas. Clang also defines `__GNUC__`, and warns about
the warning options it does not know, so the pragmas of the options known
only to Clang go in a `defined(__clang__)` branch, and those known only to
GCC in an `#elif defined(__GNUC__)` branch that follows it, not in a plain
`#else`, which would also apply to any other compiler. Comment each
condition with the compilers that it matches, as in the example.

```c++
#if defined(__GNUC__) // Both GCC and Clang, since Clang defines it too.
#pragma GCC diagnostic ignored "-Waggregate-return"
#endif // defined(__GNUC__)

#if defined(__clang__) // Clang only.
#pragma clang diagnostic ignored "-Wc++98-compat"
#pragma clang diagnostic ignored "-Wc++98-compat-pedantic"
#elif defined(__GNUC__) // GCC only, since Clang is handled above.
#pragma GCC diagnostic ignored "-Wredundant-tags"
#endif // defined(__clang__)
```

Enclose the whole group of pragmas between separator lines.

## Documentation

- Add comprehensive documentation comments accepted by Doxygen.
- Document all classes, member functions, data members, parameters, and
  return types.
- The declarations should be in the headers, the definitions in the `src`
{%- if isMicroOsPlusIII %}
  folder, and the inline definitions at the end of the header that
  declares them (or in a `*-inlines.h` header, when several headers share
  them).
{%- else %}
  folder, and the inline definitions in the `inlines/` folders under
  `include/` (for example
  `include/micro-os-plus/<name>/inlines/<file>-inlines.h`).
{%- endif %}
- Add @details sections to all declarations and definitions.
- The @brief and @details sections are displayed sequentially, so ensure the
  @details section expands on the @brief without repeating it. The @brief
  should be a concise summary of the member's purpose, whilst the @details
  should provide a more in-depth explanation, including any relevant
  information about the implementation, usage, or edge cases.
- Document private and protected members as well.
- Keep the line length below 80 characters.
- If the code already includes documentation, review and possibly
  improve it.

## Folder Structure

{% if hasFolderSrc -%}
- `/src`: contains the C++ source code.
{% endif -%}
{% if hasFolderInclude -%}
- `/include`: contains the C++ header files.
{% endif -%}
{% if hasFolderTestsPackage -%}
- `/tests`: contains the test suites and test cases.
{% endif -%}
{% if hasFolderWebsitePackage -%}
- `/website`: contains the project documentation and guides.
{% endif -%}
- `/maintenance`: contains the project maintenance resources, which are
  not published with the package: `/maintenance/config` (the formatter
  configuration files), `/maintenance/scripts` (the maintenance scripts
  and their templates), and `/maintenance/docs` (the developer notes).
{%- if hasXcdlPackage %}

When adding new source files, place them in the appropriate `src` or
`include` folder, and add them to `xcdl-package.jsonc`, from which the
top CMake and Meson configurations are generated with
`npm run xcdl-export` (see the xcdl section below); do not edit the
generated files.
{%- endif %}

## Tool Binaries

The compiler and the other binary tools are installed in the
`build/<configuration>/xpacks/.bin` folder of each build configuration,
or in the `<project>/xpacks/.bin` folder of the project root; the
JavaScript tools are in the `node_modules/.bin` folders.

## Testing
{%- if hasFolderTestsPackage %}

After major changes, run a minimal selection of tests:

- `xpm run test-selected -C tests`

After minor changes, run only the tests built with the system compiler:

- `xpm run test -C tests`

When the dependencies are linked to writable projects, run the linking
step first, so that all the dependencies are resolved:

- `xpm run link-dependencies --config <name> -C tests`

For a single configuration of a cross-compiled platform, run its
actions one at a time:

- `xpm run setup --config <name> -C tests`
- `xpm run build --config <name> -C tests`
- `xpm run test --config <name> -C tests`

The tests on QEMU are run directly; the tests on a physical board are
run only after the user confirms that the board is connected and
powered up.
{%- else %}

The project has no tests.
{%- endif %}
{%- comment %}
Keep in step with "Tests" in .github/skills/project-defaults-liquid.md.
{%- endcomment %}

{%- endif %}

{%- if githubProjectOrganization != 'xpack-dev-tools' %}

## Reviews
{%- if githubProjectOrganization == 'xpack-3rd-party' %}

The content of this project is third-party, and is not maintained here.
Code reviews, consistency checks, design reviews, and Doxygen reviews
normally make no sense for it; do not run or propose them. When the
user asks for one, say so, and proceed only after the user confirms,
limited to the files added by the xPack.
{%- endif %}

When asked for one of the following reviews, follow the separate
instructions of the corresponding skill:
{% if githubProjectOrganization == 'micro-os-plus' or topConfig.isTypescript %}
- a design review, or an API review:
  `.github/skills/design-review/SKILL.md`;
- a code review: `.github/skills/code-review/SKILL.md`;
{%- endif %}
{%- if githubProjectOrganization == 'micro-os-plus' %}
- a review of the Doxygen comments:
  `.github/skills/doxygen-review/SKILL.md`;
{%- endif %}
{%- if hasFolderWebsitePackage %}
- a website review: `.github/skills/website-review/SKILL.md`;
{%- endif %}
{%- if hasWebsiteApiReview %}
- a review of the API reference pages:
  `.github/skills/website-api-review/SKILL.md`;
{%- endif %}
- a consistency check: `.github/skills/consistency-check/SKILL.md`.

The review skills share the rules in `.github/skills/review-common.md`,
and all the skills read the facts of this project in
`.github/skills/project-defaults.md` (the defaults) and in
`.github/skills/project.md` (the differences of the project). Most
skills are generated from the `npm-packages-helper` templates
(`npm run generate-top-commons`), so the project-specific rules go in
`.github/skills/project.md`, or in a `project.md` file in the folder of
the skill, never in a generated `SKILL.md` (see
`.github/skills/README.md`).

## Git Commits

- When asked to commit, or to write a commit message, follow the separate
  instructions in `.github/skills/github-commit/SKILL.md`, which cover the
  commit message format, the GitHub issue references, and the closing
  comment of the GitHub issue.
- Do not commit without user review and approval.

## Issues

- When asked to open an issue, follow the separate instructions in
  `.github/skills/create-github-issue/SKILL.md`.
- After a commit with a `Fixes #N` trailer is pushed, add the closing
  comment to that GitHub issue, as described in
  `.github/skills/github-commit/SKILL.md` ("Issue Comment").
{%- endif %}

{%- if githubProjectOrganization == 'micro-os-plus' and hasXcdlPackage %}

## xcdl

When working with `xcdl-package.jsonc`, or when adding, removing, or
renaming a source file, an include folder, a compiler or linker option,
or a dependency, follow the separate instructions in
`.github/skills/xcdl/SKILL.md`.
{%- endif %}

## Verbal Questions

When more input from the user is required, first ask a short version
of the question aloud, with the macOS `say` program, and only then show
the full question in the chat window (in the text of the reply, or in a
question dialog), so that the spoken question draws the attention of
the user before the text appears.
