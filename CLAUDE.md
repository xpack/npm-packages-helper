# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code)
when working with code in this repository.

## Project Overview

This is **npm-packages-helper** (`@xpack/npm-packages-helper`), the
Liquid templates and the Node.js scripts that generate the common files
of the xPack, xPack Dev Tools, and µOS++ projects (`CLAUDE.md`, the
skills, the GitHub workflows, the VS Code settings, the formatter
configurations, the maintenance scripts, and merged `package.json`
properties). In the µOS++ IIIe Suite it is the `helpers/top` submodule.

It contains no library code of its own, and has no test suite. A change
here is visible only after the top commons are regenerated in the
projects that use it, so the effect of every change must be considered
for all of them.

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

## Language and Tone

- Use British English spelling and grammar (e.g., "behaviour", "colour",
  "organise", "analyse", "favour", "initialise", etc.)
- Maintain a professional and formal tone in all generated content
- Avoid colloquialisms, slang, or informal expressions
- Avoid humour, jokes, or casual remarks
- Use clear, precise, and professional language appropriate for technical
  documentation
- Avoid contractions (e.g., use "do not" instead of "don't")
- Use the Oxford comma in lists for clarity
- Maintain consistency in terminology throughout the codebase
- Prefer "folder" to "directory"

## Folder Structure

- `/templates/common`: the templates that are regenerated in every
  project, grouped by the kind of project: the files at the root of the
  folder are for all projects, `_xpack`, `_xpack-dev-tools`,
  `_micro-os-plus`, and `_micro-os-plus-iii` hold the files specific to
  one kind of project; `.github/skills/_micro-os-plus-iii` and
  `.github/workflows/_micro-os-plus-iii` are links to the
  `_micro-os-plus` folders beside them, so the µOS++ skills and
  workflows are written once, with `isMicroOsPlusIII` for the
  differences of IIIe (the generator follows the links to folders)
- `/templates/first-time`: the templates used only once, when a project
  is initialised; the files created from them are owned by the project
  and are never regenerated (for example `.claude/project.md`)
- `/maintenance/scripts`: the generator (`generate-top-commons.mjs`),
  its helper functions (`scripts-helper.mjs`), and the bash wrappers that
  run it for several projects
- `/maintenance/config/top-templates.json`: the properties of this
  project itself
- `/maintenance/docs`: the developer notes, including `config.md`, with the
  configuration properties of the known projects

## How the Templates Work

- The name of a template identifies how it is processed: `-liquid`
  files are rendered with Liquid and written without the suffix,
  `-merge-liquid` files are merged into the existing file of the project
  (`package-merge-liquid.json` merges into `package.json`), and
  `-rawliquid` files are copied without rendering, with the `-liquid`
  suffix kept in the name. The exact rules are in
  `maintenance/scripts/scripts-helper.mjs`.
- The properties available to the templates (`topConfig`,
  `githubProjectOrganization`, `githubProjectName`, and so on) are
  computed by `scripts-helper.mjs` from the
  `maintenance/config/top-templates.json` of the project that runs the
  generator, and from its repository.
- The generated files carry a "DO NOT EDIT! Automatically generated from
  template file" header, with the path of the template.
- The generator is run from the consuming project, with its
  `generate-top-commons` npm script, not from this project.

## Making Changes

- Change the template, never a generated file; a generated file that
  needs a change is fixed in its template, and regenerated.
- Project-specific rules belong in the `project.md` files of the project
  (created from the `first-time` templates), not in the common templates.
- When a template changes, check how it renders in at least one project
  of each kind that uses it, by regenerating the top commons there and
  reading the difference.
- Commit the template change in this repository first, then the
  regenerated files in each project, as separate commits.
- Scripts are ES modules (`.mjs`), written as described in the
  `create-javascript-mjs` skill of the generated projects.

## Git Commits

- When asked to commit, or to write a commit message, follow the separate
  instructions in `.claude/skills/github-commit/SKILL.md`.
- Do not commit without user review and approval.
- A GitHub issue is not mandatory for a commit of this project; refer to
  one only when it exists.

## Verbal Questions

When more input from the user is required, first ask a short version
of the question aloud, with the macOS `say` program, and only then show
the full question in the chat window (in the text of the reply, or in a
question dialog), so that the spoken question draws the attention of
the user before the text appears.
