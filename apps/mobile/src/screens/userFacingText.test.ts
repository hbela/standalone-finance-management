const fs = require("fs") as typeof import("fs");
const path = require("path") as typeof import("path");

const sourceRoot = path.resolve(__dirname, "..");
// .env.local is allowed: that message appears only in development builds.
const developerWords = /\b(SQLite|sandbox|MVP|cloud sync|Cloudflare|Add samples)\b/i;

function findDeveloperWording(file: string) {
  return fs
    .readFileSync(file, "utf8")
    .split(/\r?\n/)
    .filter((line) => !/^\s*(import|\/\/|\*|\/\*)|from "/.test(line))
    .flatMap((line) => line.match(/"[^"]*"|`[^`]*`|>[^<>{}]+</g) ?? [])
    .filter((text) => text.includes(" ") && developerWords.test(text));
}

it("keeps developer wording out of the screens", () => {
  const files = ["screens", "components"].flatMap((folder) =>
    fs
      .readdirSync(path.join(sourceRoot, folder))
      .filter((name) => name.endsWith(".tsx") && !name.includes(".test."))
      .map((name) => path.join(sourceRoot, folder, name))
  );
  expect(files.length).toBeGreaterThan(10);
  expect(files.flatMap(findDeveloperWording)).toEqual([]);
});
