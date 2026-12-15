'use strict';

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

function parseVersionParts(version) {
  if (typeof version !== 'string') {
    return { releaseLine: '1.0', patch: 0 };
  }
  const segments = version.trim().split('.');
  const major = /^\d+$/.test(segments[0] || '') ? segments[0] : '1';
  const minor = /^\d+$/.test(segments[1] || '') ? segments[1] : '0';
  const patch = /^\d+$/.test(segments[2] || '') ? Number(segments[2]) : 0;
  return { releaseLine: `${major}.${minor}`, patch };
}

function computeMilestonePatch(basePatch, commitsSinceMilestone) {
  const safeBase = Number.isFinite(basePatch) && basePatch > 0 ? Math.floor(basePatch) : 0;
  const safeCommits =
    Number.isFinite(commitsSinceMilestone) && commitsSinceMilestone > 0
      ? Math.floor(commitsSinceMilestone)
      : 0;
  return Math.max(0, safeBase, safeCommits);
}

function resolveMilestonePatchFromGit(repoRoot = path.resolve(__dirname, '..')) {
  const pkgPath = path.join(repoRoot, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const { releaseLine, patch: basePatch } = parseVersionParts(pkg.version);

  try {
    const logOut = execFileSync(
      'git',
      ['log', '--format=%H', '--', 'package.json'],
      { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    ).trim();

    if (!logOut) return basePatch;

    const commits = logOut.split(/\r?\n/).filter(Boolean);
    let milestoneSha = null;

    for (const sha of commits) {
      let rawPkg;
      try {
        rawPkg = execFileSync(
          'git',
          ['show', `${sha}:package.json`],
          { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
        );
      } catch {
        break;
      }

      const parsed = JSON.parse(rawPkg);
      const { releaseLine: commitLine } = parseVersionParts(parsed.version);
      if (commitLine === releaseLine) {
        milestoneSha = sha;
      } else {
        break;
      }
    }

    if (!milestoneSha) return basePatch;

    const countOut = execFileSync(
      'git',
      ['rev-list', '--count', `${milestoneSha}..HEAD`],
      { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    ).trim();

    const commitsSince = /^\d+$/.test(countOut) ? Number(countOut) : 0;
    return computeMilestonePatch(basePatch, commitsSince);
  } catch {
    return basePatch;
  }
}

module.exports = {
  computeMilestonePatch,
  parseVersionParts,
  resolveMilestonePatchFromGit,
};

if (require.main === module) {
  process.stdout.write(`${resolveMilestonePatchFromGit()}\n`);
}
