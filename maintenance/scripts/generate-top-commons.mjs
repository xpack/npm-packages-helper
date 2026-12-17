#!/usr/bin/env node

/*
 * This file is part of the xPack project (http://xpack.github.io).
 * Copyright (c) 2024-2026 Liviu Ionescu. All rights reserved.
 *
 * Permission to use, copy, modify, and/or distribute this software for any
 * purpose is hereby granted, under the terms of the MIT license.
 *
 * If a copy of the license was not distributed with this file, it can be
 * obtained from https://opensource.org/licenses/mit.
 */

// ----------------------------------------------------------------------------
// Generates (or refreshes) the top common files of a xpack/xpack-dev-tools/
// micro-os-plus project, from the liquid templates in the sibling
// `templates` folder. Invoked via the consuming project's
// `generate-top-commons` npm script.

import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'fs'
import path from 'path'
import { globSync } from 'glob'
import {
  parseOptions,
  checkIfShouldIgnorePath,
  prepareToPaths,
  computeContext,
  ExpectedError,
  substitute,
  processFile,
  cleanPackageJson,
  preservePackageMetadata,
} from './scripts-helper.mjs'

// ----------------------------------------------------------------------------

// Note: unlike `fileURLToPath(import.meta.url)`, `process.argv[1]` is not
// resolved through symlinks, matching the bash `$0` behaviour. This matters
// because `node_modules/@xpack/npm-packages-helper` is typically installed
// as a symlink to a shared checkout, and the project folder location is
// derived from the invocation path, not the real script location.
const scriptPath = path.resolve(process.argv[1])
const scriptName = path.basename(scriptPath)
const scriptFolderPath = path.dirname(scriptPath)

// console.log('scriptFolderPath:', scriptFolderPath)
const templatesFolderPath = path.join(path.dirname(path.dirname(scriptFolderPath)), 'templates')
// console.log('templatesFolderPath:', templatesFolderPath)

// ----------------------------------------------------------------------------

// Removes the destination folder corresponding to a template folder
// named `_common`, replacing the `--remove-folder` branch of the bash
// `process-top-template-item.sh` script.
const removeCommonFolder = (relativeFolderPath, projectFolderPath, options) => {
  if (checkIfShouldIgnorePath(relativeFolderPath, options.acceptedPath)) {
    return
  }

  const fromRelativeFolderPath = relativeFolderPath.replace(/^\.\//, '')
  const fromAbsoluteFolderPath = path.join(templatesFolderPath, 'common', fromRelativeFolderPath)
  if (!statSync(fromAbsoluteFolderPath).isDirectory()) {
    throw new ExpectedError(`${fromRelativeFolderPath} not a folder`)
  }

  // Note: unlike prepareToPaths(), _micro-os-plus is intentionally not
  // substituted here, matching the original bash behaviour.
  const toRelativeFolderPath = relativeFolderPath
    .replace('/_xpack/', '/')
    .replace('/_xpack-dev-tools/', '/')
    .replace(/^\.\//, '')
  const toAbsoluteFolderPath = path.join(projectFolderPath, toRelativeFolderPath)

  if (existsSync(toAbsoluteFolderPath)) {
    console.log(`rm ${toRelativeFolderPath}`)
    if (!options.doDryRun) {
      rmSync(toAbsoluteFolderPath, { recursive: true, force: true })
    }
  }
}

// Returns the lstat of a path, or null if it does not exist; lstat, not
// exists, to also see a dangling link.
const lstatOrNull = (somePath) => {
  try {
    return lstatSync(somePath)
  } catch {
    return null
  }
}

// Collects, recursively, the paths (relative to the merged folders) of
// the entries of `fromFolderPath` that cannot be merged into
// `toFolderPath`: those whose name already exists there, unless both
// are folders (merged recursively) or both are files with the same
// content (the destination is kept).
const collectMergeConflicts = (fromFolderPath, toFolderPath, relativeFolderPath = '') => {
  const conflicts = []
  for (const name of readdirSync(fromFolderPath).sort()) {
    const fromPath = path.join(fromFolderPath, name)
    const toPath = path.join(toFolderPath, name)
    const relativePath = path.join(relativeFolderPath, name)

    const toStat = lstatOrNull(toPath)
    if (toStat === null) {
      continue
    }
    const fromStat = lstatSync(fromPath)
    if (fromStat.isDirectory() && toStat.isDirectory()) {
      conflicts.push(...collectMergeConflicts(fromPath, toPath, relativePath))
    } else if (
      !(
        fromStat.isFile() &&
        toStat.isFile() &&
        readFileSync(fromPath).equals(readFileSync(toPath))
      )
    ) {
      conflicts.push(relativePath)
    }
  }
  return conflicts
}

// Moves the entries of `fromFolderPath` into `toFolderPath`, recursively
// for folders present in both, then removes `fromFolderPath`. Must be
// called only after collectMergeConflicts() returned no conflicts, so
// the only entries not moved are identical files.
const mergeFolder = (fromFolderPath, toFolderPath) => {
  for (const name of readdirSync(fromFolderPath)) {
    const fromPath = path.join(fromFolderPath, name)
    const toPath = path.join(toFolderPath, name)

    const toStat = lstatOrNull(toPath)
    if (toStat === null) {
      renameSync(fromPath, toPath)
    } else if (toStat.isDirectory()) {
      mergeFolder(fromPath, toPath)
    }
  }
  rmSync(fromFolderPath, { recursive: true, force: true })
}

// Keeps the skills in `.claude/skills`, where Claude Code looks for them,
// and links `.github/skills` to `../.claude/skills`, so that GitHub
// Copilot and the instruction files, which use the `.github/skills`
// paths, find them too. The templates are generated through the link.
// A project in the earlier layout (the skills in `.github/skills`, and
// `.claude/skills` a link to them, or absent) is converted by moving
// the folder. A project with its own skills in a `.claude/skills`
// folder has the `.github/skills` folder merged into it; if an entry
// exists in both with a different content, nothing is changed and the
// conflicts are reported. Any other `.claude/skills` (a file, or a link
// elsewhere) is never replaced. A failure is reported, but does not
// stop the generation.
const linkSkills = (projectFolderPath, options) => {
  const githubSkillsPath = path.join(projectFolderPath, '.github', 'skills')
  const claudeFolderPath = path.join(projectFolderPath, '.claude')
  const claudeSkillsPath = path.join(claudeFolderPath, 'skills')

  const githubStat = lstatOrNull(githubSkillsPath)
  if (githubStat === null || githubStat.isSymbolicLink()) {
    // No skills, or already linked.
    return
  }
  if (!githubStat.isDirectory()) {
    return
  }

  const claudeStat = lstatOrNull(claudeSkillsPath)
  const isOldLink =
    claudeStat !== null &&
    claudeStat.isSymbolicLink() &&
    readlinkSync(claudeSkillsPath) === path.join('..', '.github', 'skills')
  const isFolder = claudeStat !== null && claudeStat.isDirectory()

  if (claudeStat !== null && !isOldLink && !isFolder) {
    console.log(
      'warning: .claude/skills is not a folder, .github/skills not converted to a link',
    )
    return
  }

  if (isFolder) {
    const conflicts = collectMergeConflicts(githubSkillsPath, claudeSkillsPath)
    if (conflicts.length > 0) {
      console.log(
        'warning: .github/skills and .claude/skills differ in ' +
          `${conflicts.join(', ')}; .github/skills not converted to a link`,
      )
      return
    }
    console.log('merge .github/skills into .claude/skills')
  } else {
    console.log('mv .github/skills .claude/skills')
  }
  console.log('ln -s ../.claude/skills .github/skills')
  if (options.doDryRun) {
    return
  }

  try {
    if (isFolder) {
      mergeFolder(githubSkillsPath, claudeSkillsPath)
    } else {
      mkdirSync(claudeFolderPath, { recursive: true })
      if (claudeStat !== null) {
        unlinkSync(claudeSkillsPath)
      }
      renameSync(githubSkillsPath, claudeSkillsPath)
    }
    symlinkSync(path.join('..', '.claude', 'skills'), githubSkillsPath, 'dir')
  } catch (error) {
    console.log(`warning: cannot link the skills: ${error.message}`)
  }
}

// Computes the destination paths to skip for this particular project
// configuration, then delegates to processFile() for the actual
// copy/liquid substitution. Replaces the default branch of the bash
// `process-top-template-item.sh` script.
const processTemplateItem = (relativeFilePath, projectFolderPath, params) => {
  const { context, options, doForce, fromAbsoluteFolderPath, substitutionPrefix } = params

  if (checkIfShouldIgnorePath(relativeFilePath, options.acceptedPath)) {
    return
  }

  const { fromRelativeFilePath, toRelativeFilePath, toAbsoluteFilePath } = prepareToPaths(
    relativeFilePath,
    projectFolderPath,
  )

  if (path.basename(fromRelativeFilePath) === '.DS_Store') {
    console.log(`${fromRelativeFilePath} ignored`) // Skip macOS specifics.
    return
  }

  // --------------------------------------------------------------------------
  // Compute exclusions.

  const skipPages = ['.gitkeep']

  // --------------------------------------------------------------------------
  // xpack
  if (options.isXpack) {
    if (!context.topConfig.isTypescript) {
      skipPages.push(
        'tsconfig-common.json',
        'tsconfig.json',
        'src/tsconfig.json',
        'tsconfig.eslint.json',
        'tsconfig-original.json',
      )
    }


    if (!context.topConfig.useTypescriptEslint) {
      skipPages.push('.prettierignore')
      skipPages.push('eslint.config.js')
    }

    if (!context.topConfig.useApiExtractor) {
      skipPages.push('config/api-extractor.json')
    }
  // --------------------------------------------------------------------------
  // xpack-dev-tools
  } else if (options.isXpackDevTools) {
    let platformsWithCommas = `,${context.platforms},`
    if (platformsWithCommas === ',all,') {
      platformsWithCommas = ',linux-x64,linux-arm64,darwin-x64,darwin-arm64,win32-x64,'
    }

    if (
      context.topConfig.isOrganisationWeb ||
      context.topConfig.isWebDeployOnly ||
      !context.isXpack
    ) {
      skipPages.push(
        '.github/workflows/body-github-pre-releases-test.md',
        '.github/workflows/build-darwin-arm64.yml',
        '.github/workflows/build-darwin-x64.yml',
        '.github/workflows/build-linux-arm.yml',
        '.github/workflows/build-linux-arm64.yml',
        '.github/workflows/build-linux-x64.yml',
        '.github/workflows/build.yml',
        '.github/workflows/build-win32-x64.yml',
        '.github/workflows/copyright.yml',
        '.github/workflows/deep-clean.yml',
        '.github/workflows/publish-release.yml',
        '.github/workflows/test-docker-linux-arm.yml',
        '.github/workflows/test-docker-linux-intel.yml',
        '.github/workflows/test-prime.yml',
        '.github/workflows/test-xpm.yml',
        'build-assets/scripts/build.sh',
        'build-assets/scripts/test.sh',
      )
    } else {
      // Used internally.
      skipPages.push('.github/workflows/copyright.yml')
      // No longer used.
      skipPages.push('.github/workflows/build.yml')

      if (!platformsWithCommas.includes(',darwin-x64,')) {
        skipPages.push('.github/workflows/build-darwin-x64.yml')
      }
      if (!platformsWithCommas.includes(',darwin-arm64,')) {
        skipPages.push('.github/workflows/build-darwin-arm64.yml')
      }
      if (!platformsWithCommas.includes(',linux-x64,')) {
        skipPages.push(
          '.github/workflows/build-linux-x64.yml',
          '.github/workflows/test-docker-linux-intel.yml',
        )
      }
      if (!platformsWithCommas.includes(',linux-arm,')) {
        skipPages.push('.github/workflows/build-linux-arm.yml')
      }
      if (!platformsWithCommas.includes(',linux-arm64,')) {
        skipPages.push('.github/workflows/build-linux-arm64.yml')
      }
      if (!platformsWithCommas.includes(',win32-x64,')) {
        skipPages.push('.github/workflows/build-win32-x64.yml')
      }
      if (!platformsWithCommas.includes(',linux-arm64,')) {
        skipPages.push('.github/workflows/test-docker-linux-arm.yml')
      }
    }
  // --------------------------------------------------------------------------
  // micro-os-plus
  } else if (options.isMicroOsPlus) {
    // none so far.
  }

  if (context.topConfig.skipCiTests || context.packageVersion === '0.0.0') {
    skipPages.push('.github/workflows/test-ci.yml')
    skipPages.push('.github/workflows/test-pr.yml')
  }

  if (!context.topConfig.hasTriggerPublish) {
    skipPages.push('.github/workflows/trigger-publish-github-pages.yml')
  }

  if (!context.topConfig.hasTriggerPublishPreview) {
    skipPages.push('.github/workflows/trigger-publish-github-pages-preview.yml')
  }

  if (context.topConfig.isWebDeployOnly) {
    skipPages.push(
      'config/api-extractor.json',
      'src/tsconfig.json',
      'eslint.config.js',
      'config/eslint.config.js',
      'tsconfig-original.json',
      'maintenance/config/tsconfig-original.json',
      'tsconfig.eslint.json',
      'config/tsconfig.eslint.json',
    )
  }

  if (
    (!options.isMicroOsPlus && !options.isMicroOsPlusIII) ||
    context.topConfig.isWebDeployOnly
  ) {
    skipPages.push(
      'maintenance/config/.clang-format',
      'maintenance/config/.cmake-format.py',

      'maintenance/scripts/templates/CMakeLists-liquid.txt',
      'maintenance/scripts/templates/meson-liquid.build',
      'maintenance/scripts/clang-format.mjs',
      'maintenance/scripts/cmake-format.mjs',
      'maintenance/scripts/jsonc-format.mjs',
      'maintenance/scripts/xcdl-export.mjs',
    )
  }

  if (!context.hasFolderBuildAssetsPackage) {
    skipPages.push('build-assets/package.json')
  }

  if (!context.hasFolderWebsitePackage) {
    skipPages.push('.github/workflows/publish-github-pages.yml')
  }

  if (!context.topConfig.isWebDeployOnly) {
    skipPages.push('.github/workflows/publish-github-pages-from-remote.yml')
  } else {
    skipPages.push(
      '.clang-format',
      '.github/workflows/test-all.yml',
      '.github/workflows/test-ci.yml',
    )
  }

  if (context.packageVersion === '0.0.0') {
    skipPages.push('.npmignore')
  }

  if (!context.topConfig.hasTestAll) {
    skipPages.push('.github/workflows/test-all.yml')
  }

  if (!context.hasFolderTestsPackage) {
    skipPages.push(
      'tests/cmake/common-options.cmake',
      'tests/cmake/tests-main.cmake',
      'tests/meson/common-options/meson.build',
      'tests/package.json',
    )
  }

  if (context.baseUrlPreview === context.baseUrl) {
    skipPages.push('.github/workflows/trigger-publish-github-pages-preview.yml')
  }

  if (!context.topConfig.useSelfHostedRunners) {
    skipPages.push('.github/workflows/deep-clean.yml')
  }

  if (!context.topConfig.isTypescript) {
    skipPages.push('maintenance/config/tsconfig-common.json')
  }

  // The default file of `tsc --init`, not used by any project.
  skipPages.push('maintenance/config/tsconfig-original.json')

  if (!context.topConfig.useEslint) {
    skipPages.push('config/eslint.config.js')
  }

  // --------------------------------------------------------------------
  // The agent skills (`.github/skills/`). A skill has several files, so
  // they are skipped by folder prefix, not by exact path.

  const skipFolderPrefixes = []

  // The xpack-dev-tools projects have no skills yet.
  if (options.isXpackDevTools) {
    skipFolderPrefixes.push('.github/skills/')
  }

  if (!context.hasFolderWebsitePackage) {
    skipFolderPrefixes.push(
      '.github/skills/website-review/',
      '.github/skills/website-api-review/',
    )
  }

  if (!context.hasXcdlPackage) {
    skipFolderPrefixes.push('.github/skills/xcdl/')
  }

  if (options.isMicroOsPlus || options.isMicroOsPlusIII) {
    // The `doxygen-review` skill is kept, since its rules apply to the
    // comments of every µOS++ project; only its Doxygen runs depend on
    // `useDoxygen`, inside the template.
    if (!context.hasWebsiteApiReview) {
      skipFolderPrefixes.push('.github/skills/website-api-review/')
    }
  }

  if (options.isXpack && !context.topConfig.isTypescript) {
    // The TypeScript skills (the TSDoc rules, the code and the design
    // reviews, and the review of the API reference generated from the
    // TSDoc comments) do not apply to the other xpack projects.
    skipFolderPrefixes.push(
      '.github/skills/tsdoc-rules.md',
      '.github/skills/code-review/',
      '.github/skills/design-review/',
      '.github/skills/website-api-review/',
    )
  }

  if (context.githubProjectOrganization === 'xpack-3rd-party') {
    // The content is third-party, so there is no code of our own for the
    // code, design, and Doxygen reviews.
    skipFolderPrefixes.push(
      '.github/skills/code-review/',
      '.github/skills/design-review/',
      '.github/skills/doxygen-review/',
    )
  }

  if (skipFolderPrefixes.some((prefix) => toRelativeFilePath.startsWith(prefix))) {
    console.log(`skipped: ${toRelativeFilePath}`)
    return
  }

  // --------------------------------------------------------------------

  // Third party projects keep their change log in CHANGELOG-XPACK.md.
  skipPages.push(context.topConfig.isThirdParty ? 'CHANGELOG.md' : 'CHANGELOG-XPACK.md')

  if (skipPages.includes(toRelativeFilePath)) {
    console.log(`skipped: ${toRelativeFilePath}`)
    return
  }

  processFile({
    context,
    fromAbsoluteFolderPath,
    fromRelativeFilePath,
    toRelativeFilePath,
    toAbsoluteFilePath,
    substitutionPrefix,
    doForce,
    doDryRun: options.doDryRun,
  })
}

// ============================================================================
// main()

const main = () => {
  debugger

  const argv = process.argv.slice(2)

  // Parse --init, --dry-run, --clean, --quiet, --xpack, --xpack-dev-tools, --micro-os-plus.
  const options = parseOptions(argv)

  if (!options.isXpack && !options.isXpackDevTools && !options.isMicroOsPlus && !options.isMicroOsPlusIII) {
    console.log('Unsupported configuration...')
    return 1
  }

  // The script is invoked via the following top npm script:
  // "generate-top-commons": "node node_modules/@xpack/npm-packages-helper/maintenance/scripts/generate-top-commons.mjs"
  const projectFolderPath = path.dirname(
    path.dirname(path.dirname(path.dirname(path.dirname(scriptFolderPath)))),
  )
  // console.log('projectFolderPath:', projectFolderPath)
  let templatesRelativeFolderPath = templatesFolderPath.startsWith(`${projectFolderPath}/`)
    ? templatesFolderPath.slice(projectFolderPath.length + 1)
    : templatesFolderPath
  templatesRelativeFolderPath = templatesRelativeFolderPath.replace(
    /^.*?node_modules\/@xpack\//,
    '',
  )
  templatesRelativeFolderPath = templatesRelativeFolderPath.replace(
    /^.*?node_modules\/@micro-os-plus\//,
    '',
  )
  // console.log('templatesRelativeFolderPath:', templatesRelativeFolderPath)

  // ----------------------------------------------------------------------------

  // Process package.json files and leave results in the context object.
  const context = computeContext({ projectFolderPath, options })

  // ----------------------------------------------------------------------------

  if (options.doDryRun) {
    console.log()
    console.log('Dry run!')
  }

  // ----------------------------------------------------------------------------

  if (options.doInit) {
    // The root is the common folder, as in the normal processing, so that
    // the templates can include each other with paths like
    // `_micro-os-plus/package-merge-liquid.json`.
    let categoryFolderName
    if (options.isMicroOsPlus) {
      categoryFolderName = '_micro-os-plus'
    } else if (options.isMicroOsPlusIII) {
      categoryFolderName = '_micro-os-plus-iii'
    } else if (options.isXpack) {
      categoryFolderName = '_xpack'
    } else {
      throw new ExpectedError('--init not implemented yet')
    }

    // Destructive, it does not merge; only the metadata is preserved.
    const packageJsonPath = path.join(projectFolderPath, 'package.json')
    const previous = JSON.parse(readFileSync(packageJsonPath, 'utf8'))
    substitute({
      context,
      fromAbsoluteFolderPath: path.join(templatesFolderPath, 'common'),
      fromRelativeFilePath: `${categoryFolderName}/package-merge-liquid.json`,
      toAbsoluteFilePath: packageJsonPath,
      substitutionPrefix: '',
      doDryRun: options.doDryRun,
    })
    if (!options.doDryRun) {
      const rendered = JSON.parse(readFileSync(packageJsonPath, 'utf8'))
      const merged = preservePackageMetadata({
        source: previous,
        target: rendered,
      })
      writeFileSync(packageJsonPath, `${JSON.stringify(merged, undefined, 2)}\n`)
    }
  } else {
    console.log()
    console.log(`Processing template from ${templatesFolderPath}...`)

    if (options.doClean) {
      console.log()
      console.log('Cleaning the top package.json...')
      cleanPackageJson({ projectFolderPath, doDryRun: options.doDryRun })
    }

    console.log()
    console.log('Common files, cleanups...')

    const commonFolderPath = path.join(templatesFolderPath, 'common')

    // Preliminary pass to remove _common folders. It might not be used:
    // the templates have no `_common` folder at present.
    const commonDirs = globSync('**/_common', { cwd: commonFolderPath, dot: true })
      .filter((entry) => statSync(path.join(commonFolderPath, entry)).isDirectory())
      .sort()

    for (const relativeFolderPath of commonDirs) {
      removeCommonFolder(`./${relativeFolderPath}`, projectFolderPath, options)
    }

    console.log()
    console.log('Common files, overridden...')

    const commonSubstitutionPrefix = `${templatesRelativeFolderPath}/common`

    // Main pass to copy/generate common files. The links to folders are
    // followed, so that a category folder can be a link to another one
    // (`.github/skills/_micro-os-plus-iii` and
    // `.github/workflows/_micro-os-plus-iii` link to `_micro-os-plus`);
    // without `follow`, the link is listed as a single file.
    const commonFiles = globSync('**/*', {
      cwd: commonFolderPath,
      dot: true,
      nodir: true,
      follow: true,
    }).sort()

    for (const relativeFilePath of commonFiles) {
      processTemplateItem(`./${relativeFilePath}`, projectFolderPath, {
        context,
        options,
        doForce: true,
        fromAbsoluteFolderPath: commonFolderPath,
        substitutionPrefix: commonSubstitutionPrefix,
      })
    }

    console.log()
    console.log('First time proposals...')
    console.log();

    const firstTimeFolderPath = path.join(templatesFolderPath, 'first-time')
    const firstTimeSubstitutionPrefix = `${templatesRelativeFolderPath}/first-time`

    const firstTimeFiles = existsSync(firstTimeFolderPath)
      ? globSync('**/*', { cwd: firstTimeFolderPath, dot: true, nodir: true }).sort()
      : []

    for (const relativeFilePath of firstTimeFiles) {
      processTemplateItem(`./${relativeFilePath}`, projectFolderPath, {
        context,
        options,
        doForce: false,
        fromAbsoluteFolderPath: firstTimeFolderPath,
        substitutionPrefix: firstTimeSubstitutionPrefix,
      })
    }

    console.log()
    console.log('Links...')

    linkSkills(projectFolderPath, options)
  }

  console.log()
  console.log(`'${scriptName} ${argv.join(' ')}' done`)

  return 0
}

// ----------------------------------------------------------------------------

try {
  process.exitCode = main()
} catch (err) {
  if (err instanceof ExpectedError) {
    console.error(err.message)
    process.exitCode = 1
  } else {
    console.error(err.stderr?.trim() || err.message || err)
    process.exitCode = 2
  }
}

// ----------------------------------------------------------------------------
