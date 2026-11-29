/* Isolated Actions transport: installed pinned browsers and standard certificate verification. */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

function requiredDirectory(name) {
  const value = process.env[name];
  assert(value && path.isAbsolute(value), name + ' must be an explicit absolute directory');
  const resolved = fs.realpathSync(value);
  assert(fs.statSync(resolved).isDirectory(), name + ' must identify a directory');
  return resolved;
}

const toolsRoot = requiredDirectory('QA_TOOLS_ROOT');
const appRoot = requiredDirectory('QA_APP_ROOT');
const workspaceRoot = requiredDirectory('GITHUB_WORKSPACE');
assert.equal(appRoot, workspaceRoot, 'Use the reviewed operations checkout with production application files preserved');
assert.equal(fs.realpathSync(process.cwd()), workspaceRoot, 'Run from the reviewed checkout root');
assert.equal(process.env.GITHUB_ACTIONS, 'true', 'This direct transport is qualified only for the reviewed isolated Actions job');
assert.notEqual(process.env.NODE_TLS_REJECT_UNAUTHORIZED, '0', 'TLS verification must remain enabled');
for (const name of ['HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy', 'ALL_PROXY', 'all_proxy', 'CODEX_PROXY_CERT', 'NODE_EXTRA_CA_CERTS', 'NODE_USE_ENV_PROXY', 'SSL_CERT_FILE', 'SSL_CERT_DIR']) {
  assert(!process.env[name], name + ' must not be supplied to this standard-TLS hosted transport');
}
for (const name of ['playwright', 'playwright-core', '@playwright/test']) {
  assert.equal(require(path.join(toolsRoot, name, 'package.json')).version, '1.54.1', 'Pinned browser tools must agree');
}
assert.equal(require(path.join(toolsRoot, 'axe-core', 'package.json')).version, '4.10.3', 'Retain the original axe version');
const playwright = require(path.join(toolsRoot, 'playwright'));
const browserExecutables = Object.fromEntries(['chromium', 'firefox'].map(engine => {
  const executable = fs.realpathSync(playwright[engine].executablePath());
  assert(executable.startsWith('/ms-playwright/'), 'Use the browsers already installed in the pinned Playwright image');
  fs.accessSync(executable, fs.constants.X_OK);
  return [engine, executable];
}));

function hostedOutputPath(suite, configuredPath) {
  assert(['guest', 'navigation', 'a17'].includes(suite), 'Unknown hosted acceptance suite');
  assert(configuredPath && path.isAbsolute(configuredPath), 'An explicit absolute output path is required');
  const output = path.resolve(configuredPath);
  assert.equal(output, path.join(workspaceRoot, '.qa-acceptance', suite), 'Evidence must remain in the workspace-relative artifact directory');
  return output;
}

function browserLaunchOptions(engine, options = {}) {
  assert(['chromium', 'firefox'].includes(engine));
  assert.deepEqual(Object.keys(options).filter(key => !['headless', 'args', 'firefoxUserPrefs'].includes(key)), [], 'Unexpected browser transport override');
  if (options.args) {
    assert.equal(engine, 'firefox');
    assert.deepEqual(options.args, ['--marionette', '--remote-allow-system-access'], 'Only the original isolated native-zoom arguments are admitted');
  }
  if (options.firefoxUserPrefs) {
    assert.equal(engine, 'firefox');
    assert.deepEqual(Object.keys(options.firefoxUserPrefs).sort(), ['browser.zoom.full', 'marionette.port']);
    assert.equal(options.firefoxUserPrefs['browser.zoom.full'], false);
    assert(Number.isInteger(options.firefoxUserPrefs['marionette.port']) && options.firefoxUserPrefs['marionette.port'] >= 1024 && options.firefoxUserPrefs['marionette.port'] <= 65535);
  }
  return { ...options, executablePath: browserExecutables[engine] };
}

function apiRequestOptions(options = {}) {
  assert(!options.proxy && !options.ignoreHTTPSErrors, 'Standard TLS must remain enabled');
  return { ...options, ignoreHTTPSErrors: false };
}

function describeTransport() {
  return {
    executionEnvironment: 'github-actions-playwright-container',
    browserImage: 'mcr.microsoft.com/playwright:v1.54.1-noble',
    configuredProxy: null,
    proxyUsed: false,
    customCAUsed: false,
    caSource: 'standard OS and browser trust stores',
    tlsVerificationEnabled: true,
    ignoreHTTPSErrors: false,
    browserExecutables,
    playwrightVersion: '1.54.1',
    axeVersion: '4.10.3',
    applicationFilesModified: false,
    repositoryChanges: 'reviewed verification files only; source continuity is separately checked by hosted preflight',
  };
}

module.exports = { toolsRoot, appRoot, workspaceRoot, hostedOutputPath, browserLaunchOptions, apiRequestOptions, describeTransport };
