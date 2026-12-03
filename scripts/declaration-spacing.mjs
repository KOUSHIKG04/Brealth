import { readFile, readdir, writeFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { format, resolveConfig } from "prettier";
import { parsers as typescriptParsers } from "prettier/plugins/typescript";
import { parsers as babelParsers } from "prettier/plugins/babel";

const extensions = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);

const ignoredDirectories = new Set([
  ".git",
  ".next",
  ".expo",
  "coverage",
  "dist",
  "generated",
  "node_modules",
]);

async function* sourceFiles(path) {
  const entries = await readdir(path, { withFileTypes: true }).catch(
    (error) => {
      if (error.code === "ENOTDIR") return null;
      throw error;
    }
  );

  if (entries === null) {
    if (extensions.has(extname(path)) && !path.endsWith(".d.ts")) yield path;
    return;
  }

  for (const entry of entries) {
    if (entry.isDirectory() && !ignoredDirectories.has(entry.name)) {
      yield* sourceFiles(join(path, entry.name));
    } else if (
      entry.isFile() &&
      extensions.has(extname(entry.name)) &&
      !entry.name.endsWith(".d.ts")
    ) {
      yield join(path, entry.name);
    }
  }
}

function isImport(node) {
  return node.type === "ImportDeclaration";
}

async function missingGaps(source, path) {
  const isTypeScript = [".ts", ".tsx"].includes(extname(path));
  const parser = isTypeScript
    ? typescriptParsers.typescript
    : babelParsers.babel;
  const parsed = await parser.parse(source);
  const statements = (parsed.program ?? parsed).body;
  const gaps = [];

  for (let index = 1; index < statements.length; index += 1) {
    const previous = statements[index - 1];
    const current = statements[index];
    if (isImport(previous) && isImport(current)) continue;

    const previousEnd = previous.range?.[1] ?? previous.end;
    const currentStart = current.range?.[0] ?? current.start;
    const between = source.slice(previousEnd, currentStart);
    if (/\r?\n[\t ]*\r?\n/.test(between)) continue;
    gaps.push({
      position: currentStart,
      count: /\r?\n/.test(between) ? 1 : 2,
    });
  }

  return gaps;
}

const [mode, ...paths] = process.argv.slice(2);

if (!["--check", "--write"].includes(mode) || paths.length === 0) {
  console.error(
    "Usage: node scripts/declaration-spacing.mjs --check|--write <file-or-directory> [...]"
  );
  process.exit(2);
}

let checked = 0;

let affected = 0;

for (const input of paths) {
  for await (const path of sourceFiles(resolve(input))) {
    const source = await readFile(path, "utf8");
    const gaps = await missingGaps(source, path);
    checked += 1;
    if (gaps.length === 0) continue;

    affected += 1;
    console.log(`${path}: ${gaps.length} missing blank line(s)`);
    if (mode === "--write") {
      const newline = source.includes("\r\n") ? "\r\n" : "\n";
      let updated = source;
      for (const { position, count } of gaps.reverse())
        updated =
          updated.slice(0, position) +
          newline.repeat(count) +
          updated.slice(position);
      const formatted = await format(updated, {
        ...(await resolveConfig(path)),
        filepath: path,
      });
      await writeFile(path, formatted);
    }
  }
}

console.log(
  `${checked} file(s) checked; ${affected} file(s) ${mode === "--write" ? "updated" : "need spacing"}.`
);

if (mode === "--check" && affected > 0) process.exitCode = 1;
