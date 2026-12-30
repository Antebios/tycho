import { expect, test } from "bun:test";
import { checkPackage, checkPins, selectVersion } from "./comparecraft.mjs";

test("update selects the newest stable v tag with its matching embedded archive", () => {
  const release = version => ({ tag_name: `v${version}`, assets: [{ name: `comparecraft-embedded-${version}.tgz` }] });
  const releases = [
    { ...release("1.0.0"), draft: true }, { ...release("2.0.0"), prerelease: true },
    release("3.0.0-pre"), { ...release("4.0.0"), tag_name: "embedded-v4.0.0" },
    { tag_name: "v5.0.0", assets: [] }, { ...release("5.0.0"), tag_name: "v6.0.0" },
    release("0.10.0"), release("0.7.0"), release("0.9.0"),
  ];
  expect(selectVersion(releases, "0.6.0")).toBe("0.10.0");
  expect(selectVersion(releases, "0.10.0")).toBeUndefined();
  expect(selectVersion(releases, "0.11.0")).toBeUndefined();
});

test("the installed package matches both locks and rejects mismatched revisions or versions", () => {
  const { pin } = checkPins();
  const dir = "node_modules/@comparecraft/embedded";
  checkPackage(dir, pin);
  expect(() => checkPackage(dir, { ...pin, revision: "invalid" })).toThrow("same commit");
  expect(() => checkPackage(dir, { ...pin, version: "invalid" })).toThrow("version mismatch");
});
