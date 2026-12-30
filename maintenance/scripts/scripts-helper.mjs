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
// Reusable helper functions for the xPack top-commons template generator.
// Shared across the xpack/xpack-dev-tools/micro-os-plus family of projects,
// intentionally kept independent of any single consuming repository.

import { execFileSync } from 'child_process'
import {
  existsSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
  mkdirSync,
  statSync,
  chmodSync,
  rmSync,
  renameSync,
  constants,
} from 'fs'
import path from 'path'
import { globSync } from 'glob'
import { Liquid } from 'liquidjs'

// ----------------------------------------------------------------------------
// Generic utilities.

// Runs an external command, echoing it first, similar to the bash
// `run_verbose()` helper.
export const runVerbose = (appPath, args = [], options = {}) => {
  console.log()
  console.log(`[${appPath} ${args.join(' ')}]`)
  execFileSync(appPath, args, { stdio: 'inherit', ...options })
}

// Equivalent of bash's `basename`, including the trailing slashes
// handling, used to derive base URLs from homepage-like properties.
const bashBasename = (value) => {
  const trimmed = String(value ?? '').replace(/\/+$/, '')
  const index = trimmed.lastIndexOf('/')
  return index >= 0 ? trimmed.slice(index + 1) : trimmed
}

// Formats a date similar to bash's `date '+%Y-%m-%d %H:%M:%S %z'`.
const formatReleaseDate = (date) => {
  const pad = (value) => String(value).padStart(2, '0')
  const offsetMinutes = -date.getTimezoneOffset()
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const offsetHours = pad(Math.floor(Math.abs(offsetMinutes) / 60))
  const offsetRemainder = pad(Math.abs(offsetMinutes) % 60)

  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())} ` +
    `${sign}${offsetHours}${offsetRemainder}`
  )
}

// Deep-merges `source` into `target` (nested plain objects are merged
// recursively, everything else, including arrays, is overwritten),
// replacing the bash `json --deep-merge` invocation.
const deepMerge = (target, source) => {
  for (const key of Object.keys(source)) {
    const sourceValue = source[key]
    const targetValue = target[key]
    const bothPlainObjects =
      sourceValue !== null &&
      typeof sourceValue === 'object' &&
      !Array.isArray(sourceValue) &&
      targetValue !== null &&
      typeof targetValue === 'object' &&
      !Array.isArray(targetValue)

    target[key] = bothPlainObjects
      ? deepMerge(targetValue, sourceValue)
      : sourceValue
  }
  return target
}

// ----------------------------------------------------------------------------
// Preserving the metadata of the top package.json.

// The properties that describe the project and that the template cannot
// recreate.
const preservedProperties = ['keywords', 'contributors', 'funding']

// Returns `target` (rendered from the template) completed with the
// metadata of `source` (the previous package.json): the preserved
// properties, and the `repository` properties that the template does not
// set (for example `upstreamUrl`).
export const preservePackageMetadata = ({ source, target }) => {
  for (const key of preservedProperties) {
    if (key in source) {
      target[key] = source[key]
    }
  }
  if (typeof source.repository === 'object') {
    target.repository = { ...source.repository, ...target.repository }
  }
  return target
}

// ----------------------------------------------------------------------------
// Cleaning the top package.json.

// Empties, in the top package.json, the properties that the template
// (package-merge-liquid.json) recreates, so that the stale content, which
// the deep merge would otherwise keep, disappears: `dependencies`,
// `devDependencies`, the `scripts` except `generate-top-commons` (the one
// that is running), `xpack.devDependencies`, `xpack.actions`, and the
// `$dependenciesUrls` entries (top level and `xpack`) with no matching
// dependency. The properties themselves are kept, as empty objects (so
// that their position in the file is preserved); the properties that the
// template does not set (for example `xpack.dependencies` and
// `xpack.properties`) are not touched. The new content is added by the
// merge that follows; the order of the new properties can be restored with
// the reorder-package-json skill.
export const cleanPackageJson = ({ projectFolderPath, doDryRun }) => {
  const packageJsonPath = path.join(projectFolderPath, 'package.json')
  const json = JSON.parse(readFileSync(packageJsonPath, 'utf8'))
  const removed = []

  const isPlainObject = (value) =>
    value !== null && typeof value === 'object' && !Array.isArray(value)

  // Removes the entries of the object property for which `keep(key)` is
  // false, and records them; `prefix` is '' for the top level, or
  // 'xpack.' for the xpack object. Absent or non-object properties are
  // left alone.
  const clearEntries = (object, prefix, name, keep = () => false) => {
    const target = object[name]
    if (!isPlainObject(target)) {
      return
    }
    for (const key of Object.keys(target)) {
      if (!keep(key)) {
        delete target[key]
        removed.push(`${prefix}${name}.${key}`)
      }
    }
  }

  clearEntries(json, '', 'dependencies')
  clearEntries(json, '', 'devDependencies')
  // The dependencies are cleared, so all the URLs are stale.
  clearEntries(json, '', '$dependenciesUrls')
  clearEntries(json, '', 'scripts', (key) => key === 'generate-top-commons')

  if (isPlainObject(json.xpack)) {
    clearEntries(json.xpack, 'xpack.', 'devDependencies')
    clearEntries(json.xpack, 'xpack.', 'actions')
    const dependencies = json.xpack.dependencies ?? {}
    clearEntries(
      json.xpack,
      'xpack.',
      '$dependenciesUrls',
      (key) => key in dependencies
    )
  }

  if (removed.length === 0) {
    console.log('package.json is already clean')
    return
  }

  console.log(`package.json, removed: ${removed.join(', ')}`)

  if (doDryRun) {
    return
  }

  const mode = statSync(packageJsonPath).mode
  chmodSync(packageJsonPath, mode | constants.S_IWUSR)
  writeFileSync(packageJsonPath, `${JSON.stringify(json, undefined, 2)}\n`)
  chmodSync(packageJsonPath, mode)
}

// ----------------------------------------------------------------------------
// Command line options.

// Parses --init, --dry-run, --clean, --quiet, --push, --restart, --xpack, --xpack-dev-tools
// --micro-os-plus and --micro-os-plus-iii, and returns an options object
// (replacing the bash
// `parse_options()` helper, which left the same values as exported
// environment variables).
// An error caused by the input or by the configuration of the project,
// not by a defect of the script; the entry points report its message
// and set the exit status to 1.
export class ExpectedError extends Error {}

export const parseOptions = (argv) => {
  const options = {
    doInit: false,
    doDryRun: false,
    doClean: false,
    doQuiet: false,
    isXpack: false,
    isXpackDevTools: false,
    isMicroOsPlus: false,
    isMicroOsPlusIII: false,
    acceptedPath: '',
    doPush: false,
    doRestart: false,
    propertiesSuffix: '',
  }

  for (const arg of argv) {
    switch (arg) {
      case '--init':
        options.doInit = true
        break
      case '--dry-run':
        options.doDryRun = true
        break
      case '--clean':
        options.doClean = true
        break
      case '--quiet':
        options.doQuiet = true
        break
      case '--push':
        options.doPush = true
        break
      case '--restart':
        options.doRestart = true
        break
      case '--xpack':
        options.isXpack = true
        options.acceptedPath = '_xpack'
        options.propertiesSuffix = 'Xpack'
        break
      case '--xpack-dev-tools':
        options.isXpackDevTools = true
        options.acceptedPath = '_xpack-dev-tools'
        options.propertiesSuffix = 'XpackDevTools'
        break
      case '--micro-os-plus':
        options.isMicroOsPlus = true
        options.acceptedPath = '_micro-os-plus'
        options.propertiesSuffix = 'MicroOsPlus'
        break
      case '--micro-os-plus-iii':
        options.isMicroOsPlusIII = true
        options.acceptedPath = '_micro-os-plus-iii'
        options.propertiesSuffix = 'MicroOsPlusIII'
        break
      default:
        console.log(`Unsupported option ${arg}`)
    }
  }

  console.log()
  console.log(`Configuration: ${options.acceptedPath}`)

  return options
}

// ----------------------------------------------------------------------------
// Template item path helpers.

// Returns true if the relative path selects a category folder (_xpack,
// _xpack-dev-tools, _micro-os-plus) other than the accepted one, in
// which case the item must be skipped.
export const checkIfShouldIgnorePath = (relativePath, acceptedPath) => {
  const hasCategoryFolder =
    relativePath.includes('/_xpack/') ||
    relativePath.includes('/_xpack-dev-tools/') ||
    relativePath.includes('/_micro-os-plus/') ||
    relativePath.includes('/_micro-os-plus-iii/')

  return hasCategoryFolder && !relativePath.includes(`/${acceptedPath}/`)
}

// Computes the destination relative/absolute paths for a source
// relative file path, replacing the bash `prepare_paths()` helper.
export const prepareToPaths = (relativeFilePath, toAbsoluteFolderPath) => {
  const fromRelativeFilePath = relativeFilePath.replace(/^\.\//, '')

  // Each replacement below removes only the first occurrence, matching
  // the non-global bash `sed` substitutions this logic is derived from.
  const toRelativeFilePath = relativeFilePath
    .replace('/_xpack/', '/')
    .replace('/_xpack-dev-tools/', '/')
    .replace('/_micro-os-plus/', '/')
    .replace('/_micro-os-plus-iii/', '/')
    .replace('-merge-liquid', '')
    .replace('-liquid', '')
    .replace('-rawliquid', '-liquid')
    .replace(/^\.\//, '')

  const toAbsoluteFilePath = path.join(toAbsoluteFolderPath, toRelativeFilePath)

  return {
    fromRelativeFilePath,
    toRelativeFilePath,
    toAbsoluteFolderPath,
    toAbsoluteFilePath,
  }
}

// ----------------------------------------------------------------------------
// Context computation.
//
// Requires the project's package.json and, optionally, its website and
// tests package.json/config files. Builds a plain JS object (`context`)
// with all the properties used by the liquid templates. Unlike the bash
// source, there is no need to also export a flat set of `xpack_*`
// environment variables, since everything now runs in a single process.

const gitBranches = (projectFolderPath) => {
  try {
    return execFileSync('git', ['branch', '-a'], {
      cwd: projectFolderPath,
      encoding: 'utf8',
    })
  } catch {
    return ''
  }
}

const inspectEnvironment = (context, projectFolderPath) => {
  context.hasFolderWebsitePackage = existsSync(
    path.join(projectFolderPath, 'website', 'package.json')
  )
  context.hasFolderBuildAssetsPackage = existsSync(
    path.join(projectFolderPath, 'build-assets', 'package.json')
  )
  context.hasFolderTestsPackage = existsSync(
    path.join(projectFolderPath, 'tests', 'package.json')
  )
  context.hasFolderSrc = existsSync(path.join(projectFolderPath, 'src'))
  context.hasFolderInclude = existsSync(
    path.join(projectFolderPath, 'include')
  )
  // The µOS++ projects that generate their top CMake and Meson files
  // with `xcdl-export`; the others (for example the STM32CubeMX device
  // packages, or the helpers) get no xcdl skill and no xcdl scripts.
  context.hasXcdlPackage = ['xcdl-package.jsonc', 'xcdl-package.json'].some(
    (name) => existsSync(path.join(projectFolderPath, name))
  )

  const branches = gitBranches(projectFolderPath)
  context.hasBranchMaster = branches.includes('master')
  context.hasBranchDevelopment = branches.includes('development')
  context.hasBranchXpack = branches.includes('xpack')
  context.hasBranchXpackDevelopment = branches.includes('xpack-development')
  context.hasBranchWebsite = branches.includes('website')
  context.hasBranchWebpreview = branches.includes('webpreview')

  if (context.hasBranchXpackDevelopment) {
    context.branchDevelopment = 'xpack-development'
  } else if (context.hasBranchDevelopment) {
    context.branchDevelopment = 'development'
  } else if (context.hasBranchWebpreview) {
    context.branchDevelopment = 'webpreview'
  } else {
    console.log('No branch development?')
    context.branchDevelopment = 'none'
  }

  // The branch that receives the releases (the default branch on GitHub),
  // used by the skills to name the branch that closes the issues.
  context.branchMain = context.hasBranchXpack ? 'xpack' : 'master'

  if (context.hasBranchWebsite) {
    context.branchWebsite = 'website'
  } else if (context.hasBranchMaster) {
    context.branchWebsite = 'master'
  } else if (context.hasBranchXpack) {
    context.branchWebsite = 'xpack'
  } else {
    throw new ExpectedError('Branch?')
  }

  if (context.hasBranchWebpreview) {
    context.branchWebpreview = 'webpreview'
  } else if (context.hasBranchDevelopment) {
    context.branchWebpreview = 'development'
  } else if (context.hasBranchMaster) {
    context.branchWebpreview = 'master'
  } else if (context.hasBranchXpack) {
    context.branchWebpreview = 'xpack'
  } else {
    throw new ExpectedError('Branch preview?')
  }

  if (context.hasBranchXpack) {
    context.branchMain = 'xpack'
  } else if (context.hasBranchDevelopment && context.hasBranchMaster) {
    // This is tricky, if it has development, it must also have master.
    context.branchMain = 'master'
  } else if (context.hasBranchWebsite) {
    context.branchMain = 'website'
  } else if (context.hasBranchMaster) {
    context.branchMain = 'master'
  } else {
    throw new ExpectedError('Branch main?')
  }

  context.releaseDate = formatReleaseDate(new Date())
}

const processTopPackageJson = (context, packageJson) => {
  context.packageScopedName = packageJson.name ?? ''

  if (context.packageScopedName.startsWith('@')) {
    context.packageScope = context.packageScopedName
      .replace(/^@/, '')
      .replace(/\/.*/, '')
  } else {
    context.packageScope = ''
  }

  context.packageName = context.packageScopedName.replace(
    /^@[a-zA-Z0-9-]*\//,
    ''
  )
  context.packageVersion = packageJson.version ?? ''
  context.packageType = packageJson.type ?? ''
  context.packageDescription = packageJson.description ?? ''

  // Third-party packages declare the licence of the upstream content.
  context.packageLicense = packageJson.license ?? 'MIT'

  // Remove the `pre` used during development.
  context.releaseVersion = context.packageVersion.replace(/[.-]pre.*/, '')

  // Remove the pre-release.
  context.releaseSemver = context.releaseVersion.replace(/-.*/, '')

  if (context.releaseVersion !== context.releaseSemver) {
    context.releaseSubversion = context.releaseVersion
      .replace(/.*-/, '')
      .replace(/\.[0-9]*/, '')
    // Use the package.json one, but remove the `pre` used during development.
    context.releaseNpmSubversion = context.releaseVersion
      .replace(/[.-]pre.*/, '')
      .replace(/.*\./, '')
  } else {
    context.releaseSubversion = ''
    context.releaseNpmSubversion = ''
  }

  context.repositoryUrl = (packageJson.repository?.url ?? '').replace(
    /^git\+/,
    ''
  )

  const githubFullName = context.repositoryUrl
    .replace(/^https:\/\/github\.com\//, '')
    .replace(/\.git$/, '')
  context.githubProjectOrganization = githubFullName.replace(/\/.*/, '')
  context.githubProjectName = githubFullName
    .replace(/\/$/, '')
    .replace(/\.git$/, '')
    .replace(/.*\//, '')

  context.isNpmExecutable = Boolean(packageJson.bin)

  context.packageEnginesNodeVersion = (packageJson.engines?.node ?? '').replace(
    /[^0-9]*/,
    ''
  )
  context.packageEnginesNodeVersionMajor =
    context.packageEnginesNodeVersion.replace(/\..*/, '')

  context.packageDependenciesTypescriptVersion = (
    packageJson.devDependencies?.typescript ?? ''
  ).replace(/[^0-9]*/, '')

  context.packageHomepage = packageJson.homepage ?? ''
  context.packageHomepagePreview =
    packageJson.homepagePreview || context.packageHomepage

  context.packageKeywords = packageJson.keywords ?? []

  // Note: the legacy heuristic that used to derive topConfig.isTypescript,
  // isJavascript, usePrettier, useStandard, useTypescriptEslint and
  // useApiExtractor from the github project name/package.json here has
  // been dropped: in the bash source it was always immediately
  // overwritten by processTopConfig() resetting `topConfig`, so it had
  // no observable effect for projects lacking config/top-templates.json.
}

export const topConfigProperties = {
  stringProperties: [
    'descriptiveName',
    'permalinkName',
    'preferredName',
    'programName',
    'upstreamDescriptiveName',
  ],

  arrayProperties: [],
  // Optional arrays of globs, empty when missing and written to the
  // generated top-templates.json only when not empty.
  optionalArrayProperties: [
    // Globs of files to skip in all the maintenance scripts (clang-format,
    // cmake-format, jsonc-format, xcdl-export), added to the default ones
    // and to the script specific ones.
    'scriptsIgnore',
    // Globs of files to skip when running clang-format.
    'clangFormatIgnore',
    // Globs of files to skip when running cmake-format, added to the
    // default ones.
    'cmakeFormatIgnore',
    // Globs of files to skip when running jsonc-format, added to the
    // default ones.
    'jsoncFormatIgnore',
    // Globs of files to skip when running xcdl-export, added to the
    // default ones.
    'xcdlExportIgnore',
    // Globs of xcdl files for which `xcdl-export` does not generate the
    // meson.build files; `skipMeson` applies to all of them.
    'xcdlExportSkipMeson',
  ],
  // Optional arrays of globs of files to process, replacing the default
  // list of the script. Missing means use the defaults; an explicit empty
  // array means do not process any file (the action gets `--skip`), so it is
  // kept and written to the generated top-templates.json.
  optionalPatternsProperties: [
    'clangFormatPatterns',
    'cmakeFormatPatterns',
    'jsoncFormatPatterns',
    // The xcdl files, for the `xcdl-export` action.
    'xcdlExportPatterns',
  ],
  arrayPropertiesMicroOsPlus: [
    'githubActionsNodeVersions',
    'githubActionsOses',
    'githubActionsXpmVersions',
  ],
  arrayPropertiesXpack: [
    'githubActionsNodeVersions',
    'githubActionsOses',
    'githubActionsXpmVersions',
  ],
  arrayPropertiesXpackDevTools: [
    // xpack-dev-tools does not use githubActionsOses.
  ],

  booleanProperties: [
    'hasCli',
    'hasEmptyMaster',
    'hasNoGithubReleases',
    'hasObjectLibrary',
    'hasTestAll',
    'hasTriggerPublish',
    'hasTriggerPublishPreview',
    'hasWebsite',
    // Keep µTest++, installed by xpm, in the Git repository.
    'includeMicroTestPlus',
    'isJavascript',
    // Used only through npm, never installed by xpm; no xpack section.
    'isNpmOnly',
    'isOrganisationWeb',
    'isSuite',
    // A third party library; its change log is CHANGELOG-XPACK.md.
    'isThirdParty',
    'isTypescript',
    'isWebDeployOnly',
    'isWebPreview',
    'lintTests',
    'preferShortName',
    'showTestsResults',
    'skipCiTests',
    // Do not generate the meson.build files with `xcdl-export`.
    'skipMeson',
    'testCoverage',
    'useApiExtractor',
    'useDoxygen',
    'useEslint',
    'usePrettier',
    'useSelfHostedRunners',
    'useStandard',
    'useTap',
    'useTypescriptEslint',
  ],
}

const topConfigArrayDefaults = {
  githubActionsNodeVersions: ['24'],
  githubActionsOses: [
    'ubuntu-24.04',
    'ubuntu-24.04-arm',
    'macos-15-intel',
    'macos-15',
    'windows-2025',
  ],
  githubActionsXpmVersions: ['0.23.2'],
}

const processTopConfig = (context, options, rawTopConfig, hasConfigFile) => {
  context.topConfig = {}

  for (const prop of topConfigProperties.stringProperties) {
    let value = rawTopConfig[prop] ?? ''
    if (!value) {
      if (prop === 'descriptiveName') {
        value = '???'
      } else if (prop === 'permalinkName') {
        value = context.packageName
      } else if (prop === 'preferredName') {
        value = '???'
      }
    }
    context.topConfig[prop] = value
  }

  for (const prop of topConfigProperties.arrayProperties) {
    const value = rawTopConfig[prop]
    context.topConfig[prop] =
      Array.isArray(value) && value.length > 0
        ? value
        : topConfigArrayDefaults[prop]
  }
  for (const prop of topConfigProperties.optionalArrayProperties) {
    const value = rawTopConfig[prop]
    context.topConfig[prop] = Array.isArray(value) ? value : []
  }
  for (const prop of topConfigProperties.optionalPatternsProperties) {
    const value = rawTopConfig[prop]
    context.topConfig[prop] = Array.isArray(value) ? value : null
  }
  let specificArrayProperties = []
  if (options.isXpack) {
    specificArrayProperties = topConfigProperties.arrayPropertiesXpack
  } else if (options.isXpackDevTools) {
    specificArrayProperties = topConfigProperties.arrayPropertiesXpackDevTools
  } else if (options.isMicroOsPlusIII || options.isMicroOsPlus) {
    specificArrayProperties = topConfigProperties.arrayPropertiesMicroOsPlus
  }
  for (const prop of specificArrayProperties) {
    const value = rawTopConfig[prop]
    context.topConfig[prop] =
      Array.isArray(value) && value.length > 0
        ? value
        : topConfigArrayDefaults[prop]
  }

  for (const prop of topConfigProperties.booleanProperties) {
    context.topConfig[prop] = rawTopConfig[prop] === true
  }

  // Located here because it depends on descriptiveName.
  if (context.topConfig.descriptiveName) {
    if (
      !context.topConfig.descriptiveName.startsWith('xPack ') &&
      context.githubProjectOrganization.startsWith('xpack-')
    ) {
      context.longXpackName = `xPack ${context.topConfig.descriptiveName}`
    } else {
      context.longXpackName = context.topConfig.descriptiveName
    }
  } else {
    console.log('Missing descriptiveName in config/top-templates.json')
    context.longXpackName = '?'
  }

  // Located here because they depend on isOrganisationWeb.
  let baseUrl = `/${bashBasename(context.packageHomepage)}/`
  let baseUrlPreview = `/${bashBasename(context.packageHomepagePreview)}/`
  if (context.topConfig.isOrganisationWeb) {
    baseUrl = '/'
    if (!context.packageHomepagePreview) {
      baseUrlPreview = '/'
    }
  }
  context.baseUrl = baseUrl
  context.baseUrlPreview = baseUrlPreview

  // TODO: remove after all projects are migrated to config/*.json files,
  // as this should be set in the json file, not derived from other
  // properties.
  if (!hasConfigFile) {
    context.topConfig.preferredName = context.topConfig.preferShortName
      ? context.topConfig.permalinkName || context.packageName
      : context.topConfig.descriptiveName
  }
}

const writeTopTemplateConfig = (
  context,
  options,
  rawTopConfig,
  outputFilePath
) => {
  console.log()
  console.log('Writing top templates config...')

  const output = {}

  for (const prop of topConfigProperties.stringProperties) {
    const value = context.topConfig[prop]
    if (value) {
      output[prop] = value
    }
  }

  for (const prop of topConfigProperties.arrayProperties) {
    output[prop] = context.topConfig[prop]
  }

  for (const prop of topConfigProperties.optionalArrayProperties) {
    if (context.topConfig[prop].length > 0) {
      output[prop] = context.topConfig[prop]
    }
  }

  for (const prop of topConfigProperties.optionalPatternsProperties) {
    if (Array.isArray(context.topConfig[prop])) {
      output[prop] = context.topConfig[prop]
    }
  }

  let specificArrayProperties = []
  if (options.isXpack) {
    specificArrayProperties = topConfigProperties.arrayPropertiesXpack
  } else if (options.isXpackDevTools) {
    specificArrayProperties = topConfigProperties.arrayPropertiesXpackDevTools
  } else if (options.isMicroOsPlus || options.isMicroOsPlusIII) {
    specificArrayProperties = topConfigProperties.arrayPropertiesMicroOsPlus
  }
  for (const prop of specificArrayProperties) {
    output[prop] = context.topConfig[prop]
  }

  for (const prop of topConfigProperties.booleanProperties) {
    if (context.topConfig[prop]) {
      output[prop] = true
    }
  }

  // A dry run must not change the project, so the file is only checked.
  if (options?.doDryRun) {
    console.log(`(dry run, ${path.basename(outputFilePath)} not written)`)
  } else {
    const parentFolderPath = path.dirname(outputFilePath)
    mkdirSync(parentFolderPath, { recursive: true })

    writeFileSync(outputFilePath, `${JSON.stringify(output, undefined, 2)}\n`)
  }

  const outputCount = Object.keys(output).length
  const configCount = Object.keys(rawTopConfig).length

  if (rawTopConfig.preferredName) {
    if (outputCount !== configCount) {
      throw new ExpectedError(
        `top-templates.json has ${outputCount} properties, but topConfig has ` +
          `${configCount} properties`
      )
    }
  } else {
    if (outputCount !== configCount + 1) {
      throw new ExpectedError(
        `top-templates.json has ${outputCount} properties, but topConfig has ` +
          `${configCount} properties, plus preferredName`
      )
    }
  }
}

const xpackBinaryPlatformsOrder = [
  'win32-x64',
  'darwin-x64',
  'darwin-arm64',
  'linux-x64',
  'linux-arm64',
]

const processXpack = (context, packageJson, projectFolderPath) => {
  const packageXpack = packageJson.xpack

  let platforms = []
  if (!packageXpack) {
    context.isXpack = false
    context.isXpackBinary = false
  } else {
    context.isXpack = true

    const binaries = packageXpack.binaries
    if (binaries) {
      context.isXpackBinary = true

      // The order is relevant, it is kept when generating tabs and lists.
      for (const platform of xpackBinaryPlatformsOrder) {
        const platformObject = binaries.platforms?.[platform]
        if (platformObject && platformObject.skip !== true) {
          platforms.push(platform)
        }
      }
    } else {
      context.isXpackBinary = false
    }
  }

  // For top webs, to display the full list of platforms.
  if (context.topConfig.isOrganisationWeb && platforms.length === 0) {
    platforms = [...xpackBinaryPlatformsOrder]
  }
  context.platforms = platforms.join(',')

  let isNpmPublished = false
  if (
    context.isXpack ||
    context.topConfig.isTypescript ||
    context.topConfig.isJavascript
  ) {
    if (context.releaseSemver !== '0.0.0') {
      isNpmPublished = true
    }
  }
  context.isNpmPublished = isNpmPublished

  if (packageXpack && !/^0\.0[.0].*$/.test(context.releaseSemver)) {
    const versionFilePath = path.join(
      projectFolderPath,
      'build-assets',
      'scripts',
      'VERSION'
    )

    // Prefer the VERSION content, if available.
    const xpackVersion = existsSync(versionFilePath)
      ? readFileSync(versionFilePath, 'utf8').split('\n')[0]
      : context.releaseVersion

    context.xpackVersion = xpackVersion
    context.xpackSemver = xpackVersion.replace(/-.*/, '')
    context.xpackSubversion = xpackVersion.replace(/.*-/, '')

    if (context.hasTwoNumbersVersion && /\.0*$/.test(context.releaseSemver)) {
      // Remove the patch number, if zero.
      context.upstreamVersion = context.releaseSemver.replace(/\.0*$/, '')
    } else {
      context.upstreamVersion = context.releaseSemver
    }
  }
}

// ----------------------------------------------------------------------------

export const websiteConfigProperties = {
  stringProperties: [
    'armMajorMinorRelease',
    'armReleaseDate',
    'armSubRelease',
    'bashReleaseDate',
    'binutilsVersionMajor',
    'binutilsVersionMinor',
    'bisonReleaseDate',
    'branding',
    'busyboxReleaseDate',
    'busyboxTag',
    'clangReleaseDate',
    'cmakeReleaseDate',
    'coreutilsReleaseDate',
    'customAboutTitle',
    'customDeveloperTitle',
    'customGettingStartedTitle',
    'customInstallLabel',
    'customInstallTitle',
    'customMaintainerTitle',
    'customUserTitle',
    'flexReleaseDate',
    'gdbVersionMajor',
    'gdbVersionMinor',
    'llvmMingwTag',
    'm4ReleaseDate',
    'makeReleaseDate',
    'mesonReleaseDate',
    'metadataKeywords',
    'mingwVersion',
    'newlibVersion',
    'ninjaReleaseDate',
    'nodeVersion',
    'openocdCommitDate',
    'openocdCommitId',
    'patchelfReleaseDate',
    'pkgconfigReleaseDate',
    'platforms',
    'programName',
    'pythonVersion',
    'qemuReleaseDate',
    'sedReleaseDate',
    'tagline',
    'texinfoReleaseDate',
    'title',
    'triplet',
    'userGuideDescription',
    'wineReleaseDate',
  ],

  arrayProperties: [],

  booleanProperties: [
    'has100coverage',
    'hasCompatibilityNoticesPage',
    'hasCustomAbout',
    'hasCustomConfigDoxyfile',
    'hasCustomDeveloper',
    'hasCustomDeveloperSidebar',
    'hasCustomDocsNavbarItem',
    'hasCustomGettingStarted',
    'hasCustomGettingStartedSidebar',
    'hasCustomHomepageFeatures',
    'hasCustomInstall',
    'hasCustomMaintainer',
    'hasCustomSidebar',
    'hasCustomUser',
    'hasCustomUserSidebar',
    'hasDoxygenDocusaurusApi',
    'hasDoxygenReference',
    'hasHomepageExample',
    'hasHomepageTools',
    'hasMetadataMinimum',
    'hasPolicies',
    'hasToolsSidebar',
    'hasTopHomepageFeatures',
    'hasTSDocDocusaurusApi',
    'hasTwoNumbersVersion',
    'hasTypedocApi',
    'isArmToolchain',
    'isGccToolchain',
    'isInstallGlobally',
    'isOrganisationWeb',
    'isSecondaryTool',
    'isXpmDependency',
    'shareOnTwitter',
    'showDeprecatedGnuMcuAnalytics',
    'showDeprecatedRiscvGccAnalytics',
    'skipAlgolia',
    'skipContributorGuide',
    'skipFaq',
    'skipInstallCommand',
    'skipInstallGuide',
    'skipMaintainerGuide',
    'skipReleases',
    'skipTests',
    'useApiDocumenter',
    'usePluralGuides',
  ],
}

const processWebsiteConfig = (context, websiteFolderPath, options) => {
  const websitePackageJsonPath = path.join(websiteFolderPath, 'package.json')
  if (!existsSync(websitePackageJsonPath)) {
    return undefined
  }

  console.log()
  console.log('Processing website/package.json...')

  const websiteTemplatesConfigPath = path.join(
    websiteFolderPath,
    'config',
    'website-templates.json'
  )

  let rawWebsiteConfig
  if (existsSync(websiteTemplatesConfigPath)) {
    rawWebsiteConfig = JSON.parse(
      readFileSync(websiteTemplatesConfigPath, 'utf8')
    )
  } else {
    const websitePackageJson = JSON.parse(
      readFileSync(websitePackageJsonPath, 'utf8')
    )
    rawWebsiteConfig = websitePackageJson.websiteConfig
  }

  if (!rawWebsiteConfig) {
    if (
      options.doInit ||
      context.topConfig.isWebDeployOnly ||
      options.isMicroOsPlus
    ) {
      rawWebsiteConfig = {}
    } else {
      throw new ExpectedError('Missing websiteConfig')
    }
  }

  context.websiteConfig = {}
  for (const prop of websiteConfigProperties.stringProperties) {
    context.websiteConfig[prop] = rawWebsiteConfig[prop] ?? ''
  }
  for (const prop of websiteConfigProperties.booleanProperties) {
    context.websiteConfig[prop] = rawWebsiteConfig[prop] === true
  }

  // Properties not listed above are not passed to the templates; warn,
  // since a misspelled or not yet registered flag is otherwise silently
  // ignored. Keys starting with `$` (like `$link`) are metadata.
  const knownProperties = new Set([
    ...websiteConfigProperties.stringProperties,
    ...websiteConfigProperties.arrayProperties,
    ...websiteConfigProperties.booleanProperties,
  ])
  for (const prop of Object.keys(rawWebsiteConfig)) {
    if (!prop.startsWith('$') && !knownProperties.has(prop)) {
      console.warn(
        `warning: websiteConfig property '${prop}' is not known and is ` +
          'ignored; add it to websiteConfigProperties in scripts-helper.mjs'
      )
    }
  }

  return rawWebsiteConfig
}

const writeWebsiteTemplateConfig = (
  context,
  websiteFolderPath,
  rawWebsiteConfig,
  options
) => {
  console.log()
  console.log('Writing website templates config...')

  const output = {}

  for (const prop of websiteConfigProperties.stringProperties) {
    const value = context.websiteConfig[prop]
    if (prop === 'branding') {
      output[prop] = value ?? ''
    } else if (value) {
      output[prop] = value
    }
  }

  if (rawWebsiteConfig.$link) {
    output.$link = rawWebsiteConfig.$link
  }

  for (const prop of websiteConfigProperties.booleanProperties) {
    if (context.websiteConfig[prop]) {
      output[prop] = true
    }
  }

  // A dry run must not change the project, so the file is only checked.
  if (options?.doDryRun) {
    console.log('(dry run, website-templates.json not written)')
  } else {
    const configFolderPath = path.join(websiteFolderPath, 'config')
    mkdirSync(configFolderPath, { recursive: true })
    writeFileSync(
      path.join(configFolderPath, 'website-templates.json'),
      `${JSON.stringify(output, undefined, 2)}\n`
    )
  }

  const outputCount = Object.keys(output).length
  const configCount = Object.keys(rawWebsiteConfig).length
  if (outputCount !== configCount) {
    throw new ExpectedError(
      `website-templates.json has ${outputCount} properties, but websiteConfig has ` +
        `${configCount} properties`
    )
  }
}

// ----------------------------------------------------------------------------

// ----------------------------------------------------------------------------

export const testsConfigProperties = {
  stringProperties: [
    'boardConfigurations',
    'boards',
  ],

  arrayProperties: [],

  booleanProperties: [
    'hasUnitCommon',
    'hasFootprintBenchmarks',
    'skipMeson',
    'skipXcdl'
  ],
}

const processTestsConfig = (context, testsFolderPath) => {
  const testsTemplatesConfigPath = path.join(
    testsFolderPath,
    'config',
    'tests-templates.json'
  )
  const testsPackageJsonPath = path.join(testsFolderPath, 'package.json')

  let rawTestsConfig
  try {
    if (existsSync(testsTemplatesConfigPath)) {
      console.log()
      console.log('Processing tests/config/tests-templates.json...')
      rawTestsConfig = JSON.parse(
        readFileSync(testsTemplatesConfigPath, 'utf8')
      )
    } else if (existsSync(testsPackageJsonPath)) {
      console.log()
      console.log('Processing tests/package.json...')
      const testsPackageJson = JSON.parse(
        readFileSync(testsPackageJsonPath, 'utf8')
      )
      rawTestsConfig = testsPackageJson.testsConfig
    } else {
      console.log()
      console.log('No tests configuration file found.')
      rawTestsConfig = {}
    }
  } catch (error) {
    throw new ExpectedError(`Error parsing JSON: ${error.message}`)
  }

  rawTestsConfig ??= {}

  context.testsConfig = {}
  for (const prop of testsConfigProperties.stringProperties) {
    context.testsConfig[prop] = rawTestsConfig[prop] ?? ''
  }
  for (const prop of testsConfigProperties.booleanProperties) {
    context.testsConfig[prop] = rawTestsConfig[prop] === true
  }

  context.testsConfig = {
    ...context.testsConfig,
    useStaticLibrary: rawTestsConfig.useStaticLibrary === true,
    useObjectsLibrary: rawTestsConfig.useObjectsLibrary === true,
    platforms: rawTestsConfig.platforms ?? [],
    devices: rawTestsConfig.devices ?? [],
    tests: rawTestsConfig.tests ?? [],
  }
}

// Requires the project's package.json. Builds and returns the `context`
// object used when rendering the liquid templates, replacing the bash
// `compute_context()` helper.
export const computeContext = ({
  projectFolderPath,
  websiteFolderPath,
  testsFolderPath,
  options,
}) => {
  if (!projectFolderPath) {
    throw new ExpectedError('missing mandatory projectFolderPath...')
  }

  const packageJsonPath = path.join(projectFolderPath, 'package.json')
  if (!existsSync(packageJsonPath)) {
    throw new ExpectedError(`missing mandatory ${packageJsonPath}...`)
  }

  const context = {
    currentYear: new Date().getFullYear(),
    // Expose the command line flags to the liquid templates.
    isXpack: options?.isXpack === true,
    isXpackDevTools: options?.isXpackDevTools === true,
    isMicroOsPlus: options?.isMicroOsPlus === true,
    isMicroOsPlusIII: options?.isMicroOsPlusIII === true,
  }

  console.log()
  console.log(
    `Processing project ${path.basename(projectFolderPath)} properties...`
  )
  inspectEnvironment(context, projectFolderPath)

  console.log()
  console.log('Processing top package.json...')
  const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf8'))
  processTopPackageJson(context, packageJson)

  const topTemplatesMaintenanceConfigPath = path.join(
    projectFolderPath,
    'maintenance',
    'config',
    'top-templates.json'
  )
  const hasTopTemplatesMaintenanceConfigFile = existsSync(
    topTemplatesMaintenanceConfigPath
  )

  const topTemplatesConfigPath = path.join(
    projectFolderPath,
    'config',
    'top-templates.json'
  )
  const hasTopTemplatesConfigFile = existsSync(topTemplatesConfigPath)

  console.log()
  console.log(
    hasTopTemplatesMaintenanceConfigFile
      ? 'Processing maintenance/config/top-templates.json...'
      : hasTopTemplatesConfigFile
        ? 'Processing config/top-templates.json...'
        : 'Processing top package.json topConfig...'
  )
  const rawTopConfig = hasTopTemplatesMaintenanceConfigFile
    ? JSON.parse(readFileSync(topTemplatesMaintenanceConfigPath, 'utf8'))
    : hasTopTemplatesConfigFile
      ? JSON.parse(readFileSync(topTemplatesConfigPath, 'utf8'))
      : (packageJson.topConfig ?? {})
  processTopConfig(context, options, rawTopConfig, hasTopTemplatesConfigFile)

  // The order is relevant, as some of the variables depend on top config.
  processXpack(context, packageJson, projectFolderPath)

  let rawWebsiteConfig
  if (websiteFolderPath) {
    rawWebsiteConfig = processWebsiteConfig(context, websiteFolderPath, options)
  }

  if (testsFolderPath) {
    processTestsConfig(context, testsFolderPath)
  }

  // Temporary, until all projects are updated to use config/*.json files.
  if (!hasTopTemplatesConfigFile) {
    writeTopTemplateConfig(
      context,
      options,
      rawTopConfig,
      topTemplatesMaintenanceConfigPath
    )
  }

  if (
    websiteFolderPath &&
    existsSync(path.join(websiteFolderPath, 'package.json'))
  ) {
    const websiteTemplatesConfigPath = path.join(
      websiteFolderPath,
      'config',
      'website-templates.json'
    )
    if (!existsSync(websiteTemplatesConfigPath)) {
      writeWebsiteTemplateConfig(
        context,
        websiteFolderPath,
        rawWebsiteConfig,
        options
      )
    }
  }

  // The `website-api-review` skill is generated only for the µOS++
  // projects with a website and Doxygen, and for the TypeScript xpack
  // projects with a website; the generator and the templates use this
  // flag, so that they agree.
  context.hasWebsiteApiReview =
    context.hasFolderWebsitePackage &&
    (context.githubProjectOrganization === 'micro-os-plus'
      ? context.topConfig.useDoxygen === true
      : context.topConfig.isTypescript === true)

  // The folder of the Doxygen configuration: `website/doxygen` by
  // default, `doxygen` for the projects without a website that keep it
  // at the top (the IIIe RTOS).
  const doxygenConfigNames = ['config.doxyfile', 'config-common.doxyfile']
  const hasDoxyfileIn = (folder) =>
    doxygenConfigNames.some((name) =>
      existsSync(path.join(projectFolderPath, folder, name))
    )
  context.doxygenFolder =
    !hasDoxyfileIn('website/doxygen') && hasDoxyfileIn('doxygen')
      ? 'doxygen'
      : 'website/doxygen'
  context.hasDoxygenConfig =
    context.topConfig.useDoxygen === true || hasDoxyfileIn(context.doxygenFolder)

  // The projects whose top `xcdl-export` action also generates the CMake
  // and Meson files of the test programs, from the `xcdl-*.jsonc` files in
  // `tests/sources` (the IVe projects; in IIIe, the test sources are in a
  // separate project).
  context.hasXcdlTests = (context.topConfig.xcdlExportPatterns ?? []).some(
    (pattern) => pattern.startsWith('tests/sources/')
  )

  if (!options?.doQuiet) {
    console.log()
    console.log('"context": ')
    console.log(JSON.stringify(context, undefined, 2))
  }

  return context
}

// ----------------------------------------------------------------------------
// Liquid substitution and file processing.

// `partialsFolderPath` defaults to `fromAbsoluteFolderPath` (the item's own
// source folder), matching most callers; some scripts (e.g. tests commons)
// use a fixed, separate partials folder instead.
const createLiquidEngine = (
  fromAbsoluteFolderPath,
  partialsFolderPath = fromAbsoluteFolderPath
) =>
  new Liquid({
    root: [fromAbsoluteFolderPath],
    partials: [partialsFolderPath],
    extname: '.liquid',
    strictFilters: true,
    strictVariables: true,
    lenientIf: true,
  })

// Renders a liquid template file and writes the result to the
// destination, replacing the bash `substitute()` helper.
export const substitute = ({
  context,
  fromAbsoluteFolderPath,
  partialsFolderPath,
  fromRelativeFilePath,
  toRelativeFilePath,
  toAbsoluteFilePath,
  substitutionPrefix,
  doDryRun,
}) => {
  const fromProjectRelativeFilePath = `${substitutionPrefix}/${fromRelativeFilePath}`

  mkdirSync(path.dirname(toAbsoluteFilePath), { recursive: true })

  // Prefer the caller-supplied, destination-root-relative path (as
  // computed by prepareToPaths()); fall back to a cwd-relative path for
  // callers (such as `--init` entry points) that only have the absolute
  // destination path available.
  console.log(
    `liquidjs -> ${toRelativeFilePath ?? path.relative(process.cwd(), toAbsoluteFilePath)}`
  )

  const localContext = {
    ...context,
    fromFilePath: fromProjectRelativeFilePath,
  }
  const engine = createLiquidEngine(fromAbsoluteFolderPath, partialsFolderPath)
  // Read the template content directly (as the liquidjs CLI does for its
  // `@path` template option), rather than renderFileSync()/Loader.lookup(),
  // which mis-resolves extension-less dotfiles such as `.gitignore-liquid`.
  const templateContent = readFileSync(
    path.join(fromAbsoluteFolderPath, fromRelativeFilePath),
    'utf8'
  )

  if (doDryRun) {
    engine.parseAndRenderSync(templateContent, localContext)
    return
  }

  const rendered = engine.parseAndRenderSync(templateContent, localContext)
  const newFilePath = `${toAbsoluteFilePath}.new`
  writeFileSync(newFilePath, rendered)
  rmSync(toAbsoluteFilePath, { force: true })
  renameSync(newFilePath, toAbsoluteFilePath)
}

// Renders a liquid template file and deep-merges the result (expected
// to be JSON) into the destination file, replacing the bash
// `substitute_and_merge()` helper.
export const substituteAndMerge = ({
  context,
  fromAbsoluteFolderPath,
  partialsFolderPath,
  fromRelativeFilePath,
  toRelativeFilePath,
  toAbsoluteFilePath,
  substitutionPrefix,
  doDryRun,
}) => {
  const fromProjectRelativeFilePath = `${substitutionPrefix}/${fromRelativeFilePath}`

  mkdirSync(path.dirname(toAbsoluteFilePath), { recursive: true })

  // See the equivalent comment in substitute() above.
  console.log(
    `liquidjs | merge -> ${toRelativeFilePath ?? path.relative(process.cwd(), toAbsoluteFilePath)}`
  )

  const localContext = { ...context, fromFilePath: fromProjectRelativeFilePath }
  const engine = createLiquidEngine(fromAbsoluteFolderPath, partialsFolderPath)
  const templateContent = readFileSync(
    path.join(fromAbsoluteFolderPath, fromRelativeFilePath),
    'utf8'
  )
  const rendered = engine.parseAndRenderSync(templateContent, localContext)

  if (doDryRun) {
    return
  }

  const existing = existsSync(toAbsoluteFilePath)
    ? JSON.parse(readFileSync(toAbsoluteFilePath, 'utf8'))
    : {}
  const merged = deepMerge(existing, JSON.parse(rendered))

  const newFilePath = `${toAbsoluteFilePath}.new`
  writeFileSync(newFilePath, `${JSON.stringify(merged, undefined, 2)}\n`)
  rmSync(toAbsoluteFilePath, { force: true })
  renameSync(newFilePath, toAbsoluteFilePath)
}

// Copies, or renders and copies, a single template item to its
// destination, replacing the bash `process_file()` helper. The
// from/to paths are expected to have been computed by `prepareToPaths()`.
export const processFile = ({
  context,
  fromAbsoluteFolderPath,
  partialsFolderPath,
  fromRelativeFilePath,
  toRelativeFilePath,
  toAbsoluteFilePath,
  substitutionPrefix,
  doForce,
  doDryRun,
}) => {
  if (existsSync(toAbsoluteFilePath)) {
    if (!doForce) {
      console.log(`${toRelativeFilePath} exists`)
      return
    }

    // Be sure destination is writeable.
    chmodSync(
      toAbsoluteFilePath,
      statSync(toAbsoluteFilePath).mode | constants.S_IWUSR
    )
  }

  mkdirSync(path.dirname(toAbsoluteFilePath), { recursive: true })

  const fromBasename = path.basename(fromRelativeFilePath)
  const fromAbsoluteFilePath = path.join(
    fromAbsoluteFolderPath,
    fromRelativeFilePath
  )

  if (fromBasename.includes('-rawliquid')) {
    console.log(`raw -> ${toRelativeFilePath}`)
    if (!doDryRun) {
      copyFileSync(fromAbsoluteFilePath, toAbsoluteFilePath)
    }
  } else if (fromBasename.includes('-merge-liquid')) {
    substituteAndMerge({
      context,
      fromAbsoluteFolderPath,
      partialsFolderPath,
      fromRelativeFilePath,
      toRelativeFilePath,
      toAbsoluteFilePath,
      substitutionPrefix,
      doDryRun,
    })
  } else if (fromBasename.includes('-liquid')) {
    substitute({
      context,
      fromAbsoluteFolderPath,
      partialsFolderPath,
      fromRelativeFilePath,
      toRelativeFilePath,
      toAbsoluteFilePath,
      substitutionPrefix,
      doDryRun,
    })
  } else {
    console.log(`cp -> ${toRelativeFilePath}`)
    if (!doDryRun) {
      copyFileSync(fromAbsoluteFilePath, toAbsoluteFilePath)
    }
  }

  if (!doDryRun) {
    // Except package.json which may need frequent updates,
    // make everything else read only.
    if (path.basename(toAbsoluteFilePath) !== 'package.json' && doForce) {
      const mode = statSync(toAbsoluteFilePath).mode
      chmodSync(
        toAbsoluteFilePath,
        mode & ~constants.S_IWUSR & ~constants.S_IWGRP & ~constants.S_IWOTH
      )
    }
  } else if (!existsSync(toAbsoluteFilePath)) {
    console.log(`>>>> ${toRelativeFilePath} not present >>>>`)
  }
}

// ----------------------------------------------------------------------------
// Miscellaneous project maintenance helpers.

// Converts the release posts of a project into website blog entries,
// replacing the bash `import_releases()` helper. The per-post rendering
// still delegates to the (not yet converted) website-convert-release-post.sh
// sibling script.
export const importReleases = (projectFolderPath, scriptFolderPath) => {
  console.log()
  console.log(
    '----------------------------------------------------------------------------'
  )
  console.log(projectFolderPath)

  const name = path.basename(projectFolderPath)
  const websiteFolderPath = path.join(projectFolderPath, 'website')
  const xpackWwwReleasesFolderPath = path.join(
    websiteFolderPath,
    '_xpack.github.io',
    '_posts',
    'releases'
  )

  const npmPackageName = name.replace(/-xpack\.git$/, '')
  const releasesFolderPath = path.join(
    xpackWwwReleasesFolderPath,
    npmPackageName
  )
  if (!existsSync(releasesFolderPath)) {
    console.log(`No ${releasesFolderPath}, nothing to do...`)
    return
  }

  console.log()
  console.log('Release posts...')

  const files = globSync('**/*', {
    cwd: releasesFolderPath,
    dot: true,
    nodir: true,
  }).sort()
  for (const file of files) {
    execFileSync(
      'bash',
      [
        path.join(scriptFolderPath, 'website-convert-release-post.sh'),
        file,
        path.join(websiteFolderPath, 'blog'),
      ],
      { cwd: releasesFolderPath, stdio: 'inherit' }
    )
  }

  console.log()
  console.log('Validating liquidjs...')

  const blogFolderPath = path.join(websiteFolderPath, 'blog')
  const blogFiles = globSync('*.md*', { cwd: blogFolderPath }).filter(
    (file) => !path.basename(file).startsWith('_')
  )

  for (const file of blogFiles) {
    const content = readFileSync(path.join(blogFolderPath, file), 'utf8')
    if (content.includes('{{') || content.includes('{%')) {
      throw new ExpectedError(`${file} contains Liquid markers`)
    }
  }

  console.log()
  console.log('Showing descriptions...')

  for (const file of blogFiles) {
    const content = readFileSync(path.join(blogFolderPath, file), 'utf8')
    for (const line of content.split('\n')) {
      if (/(title:|description:)/.test(line)) {
        console.log(line)
      }
    }
  }
}

// Downloads the pre-release binaries of a xPack Dev Tools project,
// replacing the bash `download_binaries()` helper.
export const downloadBinaries = (context, destinationFolderPath) => {
  const targetFolderPath =
    destinationFolderPath ??
    path.join(
      process.env.HOME ?? '',
      'Downloads',
      'xpack-binaries',
      context.topConfig.permalinkName
    )

  const version = process.env.XBB_RELEASE_VERSION ?? context.xpackVersion
  const backupFolderPath = `${targetFolderPath}-bak`

  rmSync(backupFolderPath, { recursive: true, force: true })
  if (existsSync(targetFolderPath)) {
    renameSync(targetFolderPath, backupFolderPath)
  }

  mkdirSync(targetFolderPath, { recursive: true })

  const platforms = context.platforms ? context.platforms.split(',') : []
  for (const platform of platforms) {
    const extension = platform === 'win32-x64' ? 'zip' : 'tar.gz'
    const archiveName = `xpack-${context.topConfig.permalinkName}-${version}-${platform}.${extension}`
    const archiveUrl = `https://github.com/xpack-dev-tools/pre-releases/releases/download/test/${archiveName}`

    runVerbose(
      'curl',
      [
        '--location',
        '--insecure',
        '--fail',
        '--location',
        '--silent',
        '--output',
        archiveName,
        archiveUrl,
      ],
      { cwd: targetFolderPath }
    )
    runVerbose(
      'curl',
      [
        '--location',
        '--insecure',
        '--fail',
        '--location',
        '--silent',
        '--output',
        `${archiveName}.sha`,
        `${archiveUrl}.sha`,
      ],
      { cwd: targetFolderPath }
    )
  }

  rmSync(backupFolderPath, { recursive: true, force: true })
}

// ----------------------------------------------------------------------------
