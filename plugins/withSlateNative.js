const fs = require('fs');
const path = require('path');
const { withDangerousMod, withXcodeProject, IOSConfig } = require('@expo/config-plugins');

const SOURCE_FILES = ['SlateNativeHardening.m'];
const RESOURCE_FILES = ['slate-content-rules.json'];

function copyNativeFiles(projectRoot, platformProjectRoot, projectName) {
  const srcDir = path.join(projectRoot, 'native', 'ios');
  const destDir = path.join(platformProjectRoot, projectName);
  fs.mkdirSync(destDir, { recursive: true });

  for (const fileName of [...SOURCE_FILES, ...RESOURCE_FILES]) {
    const src = path.join(srcDir, fileName);
    const dest = path.join(destDir, fileName);
    if (!fs.existsSync(src)) {
      throw new Error(`[withSlateNative] Missing required native asset: ${src}`);
    }
    fs.copyFileSync(src, dest);
  }
}

function withSlateNative(config) {
  config = withDangerousMod(config, [
    'ios',
    async (modConfig) => {
      const { projectRoot, platformProjectRoot } = modConfig.modRequest;
      const projectName =
        modConfig.modRequest.projectName ||
        IOSConfig.XcodeUtils.getProjectName(projectRoot);
      copyNativeFiles(projectRoot, platformProjectRoot, projectName);
      return modConfig;
    },
  ]);

  config = withXcodeProject(config, async (modConfig) => {
    const project = modConfig.modResults;
    const projectName =
      modConfig.modRequest.projectName ||
      IOSConfig.XcodeUtils.getProjectName(modConfig.modRequest.projectRoot);

    IOSConfig.XcodeUtils.ensureGroupRecursively(project, projectName);

    for (const fileName of SOURCE_FILES) {
      const filepath = path.posix.join(projectName, fileName);
      if (!project.hasFile(filepath)) {
        IOSConfig.XcodeUtils.addBuildSourceFileToGroup({
          filepath,
          groupName: projectName,
          project,
        });
      }
    }

    for (const fileName of RESOURCE_FILES) {
      const filepath = path.posix.join(projectName, fileName);
      if (!project.hasFile(filepath)) {
        IOSConfig.XcodeUtils.addResourceFileToGroup({
          filepath,
          groupName: projectName,
          isBuildFile: true,
          project,
        });
      }
    }

    return modConfig;
  });

  return config;
}

module.exports = withSlateNative;
