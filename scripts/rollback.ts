// Offline rehearsal only. Never evaluate the selected Git revision.
import ts from "typescript-ast";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";

type Snapshot = { source: string; commit: string; author: string };
function parse(source: string, file: string) {
  const result = ts.transpileModule(source, {
    fileName: file,
    reportDiagnostics: true,
    compilerOptions: {
      target: ts.ScriptTarget.ESNext,
      jsx: ts.JsxEmit.Preserve,
    },
  });
  if (
    result.diagnostics?.some((d) => d.category === ts.DiagnosticCategory.Error)
  )
    throw Error("Cannot parse " + file);
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const functions = new Map<string, ts.FunctionDeclaration>();
  for (const node of tree.statements)
    if (ts.isFunctionDeclaration(node) && node.name && node.body) {
      if (functions.has(node.name.text))
        throw Error("Ambiguous function declaration");
      functions.set(node.name.text, node);
    }
  return { tree, functions };
}
function names(node: ts.Node) {
  const ids = new Set<string>();
  function visit(n: ts.Node) {
    if (ts.isIdentifier(n)) ids.add(n.text);
    ts.forEachChild(n, visit);
  }
  visit(node);
  return ids;
}
function outputs(node: ts.Node) {
  if (ts.isVariableStatement(node))
    return node.declarationList.declarations.flatMap((d) => [...names(d.name)]);
  if (ts.isExpressionStatement(node) && ts.isBinaryExpression(node.expression))
    return [...names(node.expression.left)];
  return [];
}
function key(s: ts.Statement) {
  if (ts.isVariableStatement(s)) return "let:" + outputs(s).join(",");
  if (ts.isReturnStatement(s)) return "return";
  if (ts.isExpressionStatement(s) && outputs(s).length)
    return "write:" + outputs(s).join(",");
  return "syntax:" + s.kind;
}
function unique(body: readonly ts.Statement[], id: string) {
  const matches = body.filter((s) => key(s) === id);
  if (matches.length !== 1)
    throw Error(
      "Statement identity is ambiguous or missing. Review the function instead.",
    );
  return matches[0]!;
}
// Compare local diagnostics without resolving imports or loading project plugins.
// Existing missing library declarations cancel out by diagnostic and multiplicity.
function localErrors(tree: ts.SourceFile) {
  const opts: ts.CompilerOptions = {
    target: ts.ScriptTarget.ESNext,
    noResolve: true,
    noLib: true,
    types: [],
    jsx: ts.JsxEmit.Preserve,
  };
  const host = ts.createCompilerHost(opts);
  host.getSourceFile = (file) => (file === tree.fileName ? tree : undefined);
  host.readFile = () => undefined;
  host.fileExists = (file) => file === tree.fileName;
  const program = ts.createProgram([tree.fileName], opts, host);
  return program
    .getSemanticDiagnostics(tree)
    .filter((d) => d.category === ts.DiagnosticCategory.Error)
    .map(
      (d) =>
        "TS" +
        d.code +
        " " +
        ts.flattenDiagnosticMessageText(d.messageText, " "),
    );
}
export function rehearse(
  file: string,
  versions: Snapshot[],
  fn: string,
  index?: number,
) {
  if (versions.length < 2 || versions.length > 102)
    throw Error("Choose a change and at most 100 later commits.");
  const cache = new Map<string, ReturnType<typeof parse>>();
  const parsed = versions.map((v) => {
    const hit = cache.get(v.source);
    if (hit) return hit;
    const ast = parse(v.source, file);
    cache.set(v.source, ast);
    return ast;
  });
  const functions = parsed.map((p) => {
    const f = p.functions.get(fn);
    if (!f) throw Error("Named function must exist throughout history.");
    return f;
  });
  const before = functions[0]!,
    after = functions[1]!;
  let old: ts.Node = before,
    chosen: ts.Node = after,
    latest: ts.Node = functions.at(-1)!;
  const tainted = new Set<string>([fn]);
  if (index !== undefined) {
    const stmt = after.body!.statements[index - 1];
    if (!Number.isSafeInteger(index) || !stmt)
      throw Error("Choose a one-based statement number.");
    const id = key(stmt);
    old = unique(before.body!.statements, id);
    chosen = unique(after.body!.statements, id);
    latest = unique(functions.at(-1)!.body!.statements, id);
    for (const name of [...outputs(old), ...outputs(chosen)]) tainted.add(name);
  }
  if (old.getText() === chosen.getText())
    throw Error("Selected unit did not change.");
  // A restored expression can also depend on a helper that a later turn rewrote.
  const inputs = new Set([...names(old), ...names(chosen)]);
  const conflicts: {
    commit: string;
    author: string;
    unit: string;
    reason: string;
  }[] = [];
  for (let i = 2; i < versions.length; i++) {
    const { commit, author } = versions[i]!;
    const prior = parsed[i - 1]!,
      current = parsed[i]!;
    const selected = functions[i]!;
    const currentUnit =
      index === undefined
        ? selected
        : unique(selected.body!.statements, key(chosen as ts.Statement));
    if (currentUnit.getText() !== chosen.getText())
      conflicts.push({
        commit,
        author,
        unit: fn,
        reason: "later write to selection",
      });
    const changed: { unit: string; node: ts.Node; ids: Set<string> }[] = [];
    for (const node of current.tree.statements) {
      if (ts.isFunctionDeclaration(node) && node.name && node.body) {
        const unit = node.name.text,
          prev = prior.functions.get(unit);
        if (prev?.getText() === node.getText()) continue;
        if (unit === fn && index !== undefined) {
          const header = (n: ts.FunctionDeclaration) =>
            n.getText().slice(0, n.body!.getStart() - n.getStart());
          if (!prev || header(prev) !== header(node))
            conflicts.push({
              commit,
              author,
              unit,
              reason: "function signature changed",
            });
          const priorStatements = new Set(
            prev?.body!.statements.map((s) => s.getText()),
          );
          for (const s of node.body.statements)
            if (!priorStatements.has(s.getText()))
              changed.push({ unit, node: s, ids: names(s) });
        } else changed.push({ unit, node, ids: names(node) });
      } else if (
        !prior.tree.statements.some((s) => s.getText() === node.getText())
      )
        changed.push({ unit: "module", node, ids: names(node) });
    }
    for (const name of inputs) {
      if (name === fn) continue;
      const prev = prior.functions.get(name),
        next = current.functions.get(name);
      if (prev?.getText() !== next?.getText())
        conflicts.push({
          commit,
          author,
          unit: name,
          reason: "selection reads changed helper",
        });
    }
    // Follow unchanged intermediary functions as well, including forward references.
    let more = true;
    while (more) {
      more = false;
      for (const [name, f] of current.functions)
        if (!tainted.has(name) && [...names(f)].some((id) => tainted.has(id))) {
          tainted.add(name);
          more = true;
        }
      for (const s of selected.body!.statements)
        if ([...names(s)].some((n) => tainted.has(n)))
          for (const n of outputs(s))
            if (!tainted.has(n)) {
              tainted.add(n);
              more = true;
            }
    }
    for (const { unit, ids } of changed) {
      const dependency = [...ids].find((id) => tainted.has(id));
      if (dependency)
        conflicts.push({
          commit,
          author,
          unit,
          reason: "depends on " + dependency,
        });
    }
  }
  const head = versions.at(-1)!.source;
  const candidate =
    head.slice(0, latest.getStart()) + old.getText() + head.slice(latest.end);
  if (!conflicts.length) {
    const previous = localErrors(parsed.at(-1)!.tree);
    for (const diagnostic of localErrors(parse(candidate, file).tree)) {
      const match = previous.indexOf(diagnostic);
      if (match !== -1) previous.splice(match, 1);
      else
        conflicts.push({
          commit: versions.at(-1)!.commit,
          author: versions.at(-1)!.author,
          unit: fn,
          reason: "new local diagnostic: " + diagnostic,
        });
    }
  }
  return {
    commit: versions[1]!.commit,
    author: versions[1]!.author,
    fn,
    index,
    head: versions.at(-1)!.commit,
    conflicts,
    candidate: conflicts.length ? null : candidate,
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { values: v } = parseArgs({
    options: {
      commit: { type: "string" },
      file: { type: "string" },
      function: { type: "string" },
      statement: { type: "string" },
      out: { type: "string" },
    },
  });
  const file = v.file;
  if (
    !file ||
    !/^([\w.-]+\/)*[\w.-]+\.tsx?$/.test(file) ||
    file.split("/").includes("..") ||
    !v.function ||
    !v.commit ||
    !/^[a-f0-9]{7,40}$/.test(v.commit)
  )
    throw Error(
      "Supply --commit SHA --file path.ts --function name [--statement N] [--out new-file]",
    );
  const git = (...args: string[]) =>
    execFileSync("git", args, { encoding: "utf8", maxBuffer: 1024 * 1024 });
  const sha = git("rev-parse", "--verify", v.commit + "^{commit}").trim();
  const log = git("rev-list", "--first-parent", "--max-count=102", "HEAD")
    .trim()
    .split("\n");
  const at = log.indexOf(sha);
  if (at < 0 || !log[at + 1])
    throw Error(
      "Choose a non-root commit in the last 101 first-parent commits.",
    );
  let bytes = 0;
  const versions = log
    .slice(0, at + 2)
    .reverse()
    .map((commit) => {
      const source = git("show", commit + ":" + file);
      bytes += Buffer.byteLength(source);
      if (bytes > 8 * 1024 * 1024)
        throw Error("History exceeds the 8 MiB analysis budget.");
      return {
        commit,
        author: git("show", "-s", "--format=%an", commit).trim(),
        source,
      };
    });
  const { candidate, ...receipt } = rehearse(
    file,
    versions,
    v.function,
    v.statement === undefined ? undefined : Number(v.statement),
  );
  if (candidate !== null && v.out)
    writeFileSync(v.out, candidate, { flag: "wx", mode: 0o600 });
  console.log(
    JSON.stringify(
      {
        ...receipt,
        status: candidate === null ? "blocked" : "rehearsed",
        output: candidate === null ? null : (v.out ?? null),
      },
      null,
      2,
    ),
  );
  if (candidate === null) process.exitCode = 2;
}
