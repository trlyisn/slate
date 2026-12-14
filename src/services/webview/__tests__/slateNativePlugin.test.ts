import fs from 'fs';
import os from 'os';
import path from 'path';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const xcode = require('xcode');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const withSlateNative = require('../../../../plugins/withSlateNative');

const MINIMAL_PBXPROJ = `// !$*UTF8*$!
{
	archiveVersion = 1;
	classes = {
	};
	objectVersion = 54;
	objects = {

/* Begin PBXBuildFile section */
/* End PBXBuildFile section */

/* Begin PBXFileReference section */
		13B07F961A680F5B00A75B9A /* Slate.app */ = {isa = PBXFileReference; explicitFileType = wrapper.application; includeInIndex = 0; path = Slate.app; sourceTree = BUILT_PRODUCTS_DIR; };
/* End PBXFileReference section */

/* Begin PBXGroup section */
		83CBB9F61A601CBA00E9B192 = {
			isa = PBXGroup;
			children = (
				13B07FAE1A68108700A75B9A /* Slate */,
				83CBBA001A601CBA00E9B192 /* Products */,
			);
			indentWidth = 2;
			sourceTree = "<group>";
			tabWidth = 2;
		};
		13B07FAE1A68108700A75B9A /* Slate */ = {
			isa = PBXGroup;
			children = (
			);
			name = Slate;
			sourceTree = "<group>";
		};
		83CBBA001A601CBA00E9B192 /* Products */ = {
			isa = PBXGroup;
			children = (
				13B07F961A680F5B00A75B9A /* Slate.app */,
			);
			name = Products;
			sourceTree = "<group>";
		};
/* End PBXGroup section */

/* Begin PBXNativeTarget section */
		13B07F861A680F5B00A75B9A /* Slate */ = {
			isa = PBXNativeTarget;
			buildConfigurationList = 13B07F931A680F5B00A75B9A /* Build configuration list for PBXNativeTarget "Slate" */;
			buildPhases = (
				13B07F871A680F5B00A75B9A /* Sources */,
				13B07F8E1A680F5B00A75B9A /* Resources */,
			);
			buildRules = (
			);
			dependencies = (
			);
			name = Slate;
			productName = Slate;
			productReference = 13B07F961A680F5B00A75B9A /* Slate.app */;
			productType = "com.apple.product-type.application";
		};
/* End PBXNativeTarget section */

/* Begin PBXProject section */
		83CBB9F71A601CBA00E9B192 /* Project object */ = {
			isa = PBXProject;
			attributes = {
			};
			buildConfigurationList = 83CBB9FA1A601CBA00E9B192 /* Build configuration list for PBXProject "Slate" */;
			compatibilityVersion = "Xcode 12.0";
			mainGroup = 83CBB9F61A601CBA00E9B192;
			productRefGroup = 83CBBA001A601CBA00E9B192 /* Products */;
			targets = (
				13B07F861A680F5B00A75B9A /* Slate */,
			);
		};
/* End PBXProject section */

/* Begin PBXResourcesBuildPhase section */
		13B07F8E1A680F5B00A75B9A /* Resources */ = {
			isa = PBXResourcesBuildPhase;
			buildActionMask = 2147483647;
			files = (
			);
			runOnlyForDeploymentPostprocessing = 0;
		};
/* End PBXResourcesBuildPhase section */

/* Begin PBXSourcesBuildPhase section */
		13B07F871A680F5B00A75B9A /* Sources */ = {
			isa = PBXSourcesBuildPhase;
			buildActionMask = 2147483647;
			files = (
			);
			runOnlyForDeploymentPostprocessing = 0;
		};
/* End PBXSourcesBuildPhase section */

/* Begin XCConfigurationList section */
		83CBB9FA1A601CBA00E9B192 /* Build configuration list for PBXProject "Slate" */ = {
			isa = XCConfigurationList;
			buildConfigurations = (
			);
			defaultConfigurationIsVisible = 0;
			defaultConfigurationName = Release;
		};
		13B07F931A680F5B00A75B9A /* Build configuration list for PBXNativeTarget "Slate" */ = {
			isa = XCConfigurationList;
			buildConfigurations = (
			);
			defaultConfigurationIsVisible = 0;
			defaultConfigurationName = Release;
		};
/* End XCConfigurationList section */

	};
	rootObject = 83CBB9F71A601CBA00E9B192 /* Project object */;
}
`;

describe('withSlateNative config plugin', () => {
  it('copies native files and wires valid POSIX paths into Sources and Resources build phases', async () => {
    const repoRoot = path.resolve(__dirname, '../../../..');
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'slate-plugin-test-'));

    try {
      const iosDir = path.join(tmpRoot, 'ios');
      const pbxDir = path.join(iosDir, 'Slate.xcodeproj');
      fs.mkdirSync(pbxDir, { recursive: true });
      const pbxPath = path.join(pbxDir, 'project.pbxproj');
      fs.writeFileSync(pbxPath, MINIMAL_PBXPROJ, 'utf8');

      const config = withSlateNative({ name: 'Slate', slug: 'slate' });
      expect(config.mods?.ios?.dangerous).toBeDefined();
      expect(config.mods?.ios?.xcodeproj).toBeDefined();

      // Run dangerous mod (copies files from repoRoot/native/ios -> tmpRoot/ios/Slate)
      await config.mods.ios.dangerous({
        ...config,
        modRequest: {
          projectRoot: repoRoot,
          platformProjectRoot: iosDir,
          projectName: 'Slate',
          platform: 'ios',
          modName: 'dangerous',
        },
        modResults: undefined,
      });

      const copiedObjc = path.join(iosDir, 'Slate', 'SlateNativeHardening.m');
      const copiedRules = path.join(iosDir, 'Slate', 'slate-content-rules.json');
      expect(fs.existsSync(copiedObjc)).toBe(true);
      expect(fs.existsSync(copiedRules)).toBe(true);

      // Run xcodeproj mod with real xcode parser
      const project = xcode.project(pbxPath);
      project.parseSync();

      const updated = await config.mods.ios.xcodeproj({
        ...config,
        modRequest: {
          projectRoot: repoRoot,
          platformProjectRoot: iosDir,
          projectName: 'Slate',
          platform: 'ios',
          modName: 'xcodeproj',
        },
        modResults: project,
      });

      const outPbx = updated.modResults.writeSync();
      expect(outPbx).toContain('path = "Slate/SlateNativeHardening.m";');
      expect(outPbx).toContain('path = "Slate/slate-content-rules.json";');
      expect(outPbx).not.toContain('Slate/Slate/');
      expect(outPbx).not.toContain('Slate\\');

      const sourcesPhase = updated.modResults.hash.project.objects.PBXSourcesBuildPhase[
        '13B07F871A680F5B00A75B9A'
      ];
      const resourcesPhase = updated.modResults.hash.project.objects.PBXResourcesBuildPhase[
        '13B07F8E1A680F5B00A75B9A'
      ];
      expect(
        sourcesPhase.files.some((f: { comment?: string }) =>
          (f.comment ?? '').includes('SlateNativeHardening.m'),
        ),
      ).toBe(true);
      expect(
        resourcesPhase.files.some((f: { comment?: string }) =>
          (f.comment ?? '').includes('slate-content-rules.json'),
        ),
      ).toBe(true);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('preserves ARC init-family naming for swizzled WKWebView initializer', () => {
    const objcPath = path.resolve(
      __dirname,
      '../../../../native/ios/SlateNativeHardening.m',
    );
    const source = fs.readFileSync(objcPath, 'utf8');
    expect(source).toContain('initWithSlateFrame:configuration:');
    expect(source).not.toContain('slate_initWithFrame:');
    expect(source).not.toContain('dispatch_sync(dispatch_get_main_queue()');
    expect(source).toContain('subview.userInteractionEnabled = NO;');
  });
});
