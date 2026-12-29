# Defaults of the Project Facts — {{ topConfig.descriptiveName }}

<!--
DO NOT EDIT! Automatically generated from template file:
{{ fromFilePath }};
put the project rules in .github/skills/project.md; see
.github/skills/README.md.
-->

The default values of the project facts that the skills read. The
headings are those of `.github/skills/project.md`; a heading that is
absent from `project.md` keeps the default below, and a heading that is
present extends it, or overrides it where the two disagree (a heading
that says "None", or "Not applicable", removes the default). Read this
file first, then `project.md`.

## Tests

{%- if hasFolderTestsPackage %}
{%- if githubProjectOrganization == 'micro-os-plus' %}

- After major changes, run a minimal selection of tests:
  `xpm run test-selected -C tests`.
- After minor changes, run only the tests built with the system
  compiler: `xpm run test -C tests`.
- For a change that affects the embedded targets, also run the
  platform-specific actions of `tests/package.json` (the
  `test-qemu-cortex-*` actions), or, for a single configuration,
  `xpm run setup`, `xpm run build`, and `xpm run test`, each with
  `--config <name> -C tests`.
- The tests on QEMU are run directly; the tests on a physical board
  are run only after the user confirms that the board is connected and
  powered up.
- When the dependencies are linked to writable projects, run
  `xpm run link-dependencies --config <name> -C tests` first.
{%- comment %}
Keep in step with "Testing" in CLAUDE-liquid.md.
{%- endcomment %}
{%- else %}

- After each change, run `npm run compile` and `npm test`.
{%- endif %}
{%- else %}

- The project has no tests.
{%- endif %}

## Probes

{%- if githubProjectOrganization == 'micro-os-plus' and isMicroOsPlusIII %}

The sources cannot be compiled alone: they need a port, the application
configuration (`<cmsis-plus/os-app-config.h>`), and the platform files.
Build the probe programs in the scratchpad folder, with the compiler
and the flags of a test of an existing test build folder (from its
`compile_commands.json` or its build rules), and link them with the
objects of that build, except those of the test itself. The build
folders are those of the tests of the RTOS, which link the port under
review; the command that builds and runs a probe in this way is given
under "Probes" in `project.md`.

{%- elsif githubProjectOrganization == 'micro-os-plus' %}

Build the probe programs in the scratchpad folder, against the sources
of the project, with no other dependency:

```sh
P=<scratch>/probe
W="-Wall -Wextra -Wpedantic"
mkdir -p "$P"
# Write the probe program to "$P/p1.cpp" first.
for f in src/*.cpp
do
  c++ -std=c++20 $W -Iinclude -c "$f" -o "$P/$(basename "$f" .cpp).o"
done
c++ -std=c++20 $W -Iinclude "$P/p1.cpp" "$P"/*.o -o "$P/p1"
"$P/p1"
```

When the code of the project is specific to the embedded targets, so
that a probe cannot run on the host, the probe only checks what
compiles, with the cross compiler of the target (from the `xpacks/.bin/`
folder of a project that uses it, for example a test build folder),
with `-c`; the compiler and the flags are given under "Probes" in
`project.md`. The behaviour is checked by the tests of the projects
that use this one.
{%- else %}

Run `npm run compile`, so that `dist/` is current, and write an ES
module probe (`.mjs`) in the scratchpad folder, which imports the
absolute path of `dist/index.js`; run it with `node`.
{%- endif %}

## Generated Files

{% if githubProjectOrganization == 'micro-os-plus' -%}
{% if hasXcdlPackage -%}
- The top-level `CMakeLists.txt` and `meson.build` are generated from
  `xcdl-package.jsonc` with `xpm run xcdl-export`; they are never
  edited by hand (see the `xcdl` skill).
{%- else -%}
- There is no `xcdl-package.jsonc`; the CMake files, if any, are
  written by hand.
{%- endif %}
{%- if hasXcdlTests %}
- The `CMakeLists.txt` and `meson.build` of the test programs in
  `tests/sources/` are generated from their `xcdl-*.jsonc` files by the
  same action, run in the top folder.
{%- endif %}
{%- if hasFolderTestsPackage and isMicroOsPlusIII == false %}
- The platform files in `tests/platforms/` (their `CMakeLists.txt`,
  `meson.build`, and project definitions) and the generated scripts in
  `tests/scripts/` come from the `build-helper` templates, and are
  regenerated with `npm run generate-tests-commons` in `tests/`; the
  `cmake/definitions.cmake` and `cmake/artefacts.cmake` files of the
  platforms are local.
{%- endif %}
- The top-level common files, including the skills in
  `.github/skills/` (except `project.md`, the `project.md` files of the
  skill folders, and the skills that belong to this project only), come
  from the `npm-packages-helper` templates, and are regenerated with
  `npm run generate-top-commons`.
{%- if hasFolderWebsitePackage %}
- The website files with a `DO NOT EDIT!` header come from the
  `docusaurus-template-liquid` templates (see the `website-review`
  skill).
{%- endif %}
{%- else -%}
- The files with a `DO NOT EDIT!` header are generated from templates
  (named in the header) and are fixed in their templates.
{%- endif %}
{%- if topConfig.isTypescript %}
- The common files (the GitHub workflows, the `_common` folders and
  other shared files under `website/`, part of the root files, and the
  generated skills) are generated by `npm run generate-top-commons` (and
  the website commons) from the templates in `@xpack/npm-packages-helper`,
  and are never edited by hand.
- The compiled `dist/` folder (including the `*.d.ts` and `*.js.map`
  files) is tracked; it is regenerated by `npm run compile`, and it is
  committed separately (see "Compiled Output" in `github-commit/SKILL.md`).
{%- endif %}

## Files Not to Commit

- The `node_modules/` and `xpacks/` folders, the build folders, and
  the `.tgz` packages.

## Review Documents

- None yet; the review reports are written to `maintenance/docs/`.

## Breaking Changes

- The public API
{%- if githubProjectOrganization == 'micro-os-plus' %} (the public headers in
  `include/`)
{%- else %} (the names exported by the
  package)
{%- endif %}, the behaviour that the documentation describes, and the
  minimum supported toolchains.

## Documentation Updates

{%- if hasFolderWebsitePackage %}

- The hand-written pages of the website are in `website/docs/`; the
  files with a `DO NOT EDIT!` header are not edited directly, but
  through their templates.
- The API reference pages under
  `website/docs/api/` are generated, and are not to be edited.
{%- else %}

- The project has no website.
{%- endif %}

## Paths

- The paths in the reports and in the issues are relative to the
  repository root.
