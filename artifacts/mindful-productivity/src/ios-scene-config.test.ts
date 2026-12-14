import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

function readProjectFile(relativePath: string): string {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

const INFO_PLIST = "ios/App/App/Info.plist";
const SCENE_DELEGATE = "ios/App/App/SceneDelegate.swift";
const APP_DELEGATE = "ios/App/App/AppDelegate.swift";
const PBXPROJ = "ios/App/App.xcodeproj/project.pbxproj";
const FILE_REF_ID = "7C1E5A0B2D3F4A6B8C9D0E11";
const BUILD_FILE_ID = "7C1E5A0B2D3F4A6B8C9D0E12";

function countOf(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

describe("iOS UIScene lifecycle (iOS 27 SDK requirement)", () => {
  it("declares the scene manifest and keeps launch-critical plist keys", () => {
    const plist = readProjectFile(INFO_PLIST);
    expect(plist).toContain("UIApplicationSceneManifest");
    expect(plist).toContain("UISceneDelegateClassName");
    expect(plist).toContain("$(PRODUCT_MODULE_NAME).SceneDelegate");
    expect(plist).not.toContain("UISceneStoryboardFile");
    expect(plist).not.toContain("armv7");
    expect(plist).toContain("<string>arm64</string>");
    expect(plist).toContain("NSMicrophoneUsageDescription");
    expect(plist).toContain("NSSpeechRecognitionUsageDescription");
    expect(plist).toContain("UISupportedInterfaceOrientations~ipad");
    expect(plist).not.toContain("UIRequiresFullScreen");
  });

  it("declares no background modes (App Review 2.5.4: no background audio)", () => {
    const plist = readProjectFile(INFO_PLIST);
    expect(plist).not.toContain("UIBackgroundModes");
    expect(plist).not.toMatch(/<string>audio<\/string>/);
  });

  it("describes microphone and speech use accurately (Apple Speech, text only to the AI provider)", () => {
    const plist = readProjectFile(INFO_PLIST);
    expect(plist).toContain("Apple's speech recognition");
    expect(plist).not.toContain("is not uploaded");
  });

  it("has a SceneDelegate that builds the Capacitor bridge and forwards URLs", () => {
    expect(existsSync(resolve(process.cwd(), SCENE_DELEGATE))).toBe(true);
    const swift = readProjectFile(SCENE_DELEGATE);
    expect(swift).toContain("CAPBridgeViewController()");
    expect(swift).toContain("makeKeyAndVisible");
    expect(swift).toContain("ApplicationDelegateProxy.shared");
  });

  it("wires the scene configuration in AppDelegate without activating audio at launch", () => {
    const swift = readProjectFile(APP_DELEGATE);
    expect(swift).toContain("configurationForConnecting");
    expect(swift).toContain("SceneDelegate.self");
    expect(swift).not.toContain("setActive(true)");
  });

  it("registers SceneDelegate.swift in the Xcode project", () => {
    const pbx = readProjectFile(PBXPROJ);
    expect(countOf(pbx, FILE_REF_ID)).toBe(3);
    expect(countOf(pbx, BUILD_FILE_ID)).toBe(2);
    expect(pbx).toContain(`${BUILD_FILE_ID} /* SceneDelegate.swift in Sources */ = {isa = PBXBuildFile;`);
    expect(pbx).toContain(`${FILE_REF_ID} /* SceneDelegate.swift */ = {isa = PBXFileReference;`);
    expect(countOf(pbx, "PRODUCT_BUNDLE_IDENTIFIER = com.kindease.app;")).toBe(2);
    expect(countOf(pbx, "PRODUCT_BUNDLE_IDENTIFIER")).toBe(2);
    expect(countOf(pbx, "MARKETING_VERSION = 1.0.24;")).toBe(2);
    expect(countOf(pbx, "CURRENT_PROJECT_VERSION = 5;")).toBe(2);
  });

  it("pins Codemagic to Xcode 26 and keeps the iOS bundle id", () => {
    const yaml = readFileSync(resolve(process.cwd(), "../../codemagic.yaml"), "utf8");
    expect(yaml).toMatch(/^\s*xcode:\s*26(\.\d+)*\s*$/m);
    expect(yaml).not.toMatch(/xcode:\s*latest/);
    expect(yaml).toContain("com.kindease.app");
    expect(yaml).toContain("APP_STORE_APPLE_ID");
  });

  it("keeps the Android appId unchanged", () => {
    expect(readProjectFile("capacitor.config.ts")).toContain(
      'appId: "com.davidhendrya.mindfulspace"',
    );
  });
});
