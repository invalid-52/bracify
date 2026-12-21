import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parse,
  print,
  transform,
  compare,
  convert,
  pointer,
  resolvePointer,
  MAX,
  first,
} from "../src/json.js";
import { parseCommand, fuzzyScore } from "../src/commands.js";
const root = (text) => parse(text).root;
const compact = (text) => print(root(text), "");
test("original editor behavior, indentation and minification", () => {
  assert.equal(print(root(first)), JSON.stringify(JSON.parse(first), null, 2));
  assert.equal(
    print(root(first), "\t"),
    JSON.stringify(JSON.parse(first), null, "\t"),
  );
  assert.equal(compact(first), JSON.stringify(JSON.parse(first)));
});
test("preserves number precision and escapes", () => {
  const s = String.raw`[9007199254740993123,-0,3.1400e-10,1E+412,"\uCAFE","a\\b","a\/b","\""]`;
  assert.equal(compact(print(root(s))), s);
});
test("JSON scalars, Unicode and HTML-like strings", () => {
  for (const s of [
    "true",
    "false",
    "1",
    "null",
    '""',
    "{}",
    "[]",
    '"日本語 🚀"',
    '"<img onerror=alert(1)>"',
  ])
    assert.equal(compact(s), s);
});
test("duplicates, prototype-like keys and numeric key order", () => {
  const s = '{"11":true,"2":false,"__proto__":0,"k":1,"\\u006b":2}';
  assert.equal(parse(s).duplicates, 1);
  assert.equal(compact(s), s);
});
test("deep sort leaves arrays intact", () => {
  assert.equal(
    print(root('[{"z":{"y":1,"a":2},"c":true},0]'), "", true),
    '[{"c":true,"z":{"a":2,"y":1}},0]',
  );
});
test("handles empty input and locates a trailing comma", () => {
  assert.ok(parse(" \t\n").empty);
  const e = parse('{\n "a": 1,\n}');
  assert.equal(e.line, 3);
  assert.equal(e.column, 1);
  assert.match(e.error, /trailing/);
});
test("rejects malformed input", () => {
  for (const s of [
    "[1,]",
    "00",
    "[1 2]",
    "+1",
    "1e",
    "NaN",
    "undefined",
    "{} []",
    '"line\nbreak"',
    '"\\q"',
    "{}//comment",
    '{"a":}',
    "[",
    '{"x":1,}',
    "{'x':4}",
    "null\u00a0",
  ])
    assert.ok(parse(s).error, s);
});
test("depth, value count, expansion and input limits", () => {
  assert.ok(parse("[".repeat(130) + "0" + "]".repeat(130)).limit);
  assert.ok(parse("[" + "0,".repeat(40000) + "0]").limit);
  assert.ok(parse(" ".repeat(MAX + 1)).limit);
  assert.throws(() => print(root("[1]"), " ".repeat(MAX * 2)), /exceeds/);
});
test("transform preview keeps source intact, detects collisions and respects literal replacements", () => {
  const s = '{"appName":"a","app_name":"b"}',
    r = root(s);
  assert.throws(() => transform(r, { action: "snake" }), /Duplicate/);
  const out = transform(r, { action: "strings", find: "a", replace: "$&" });
  assert.equal(out.changes, 1);
  assert.equal(print(out.node, ""), '{"appName":"$&","app_name":"b"}');
  assert.equal(print(r, ""), s);
});
test("mask and camel case traverse arrays", () => {
  const node = root('[{"api_token":"private","user_id":42}]');
  const masked = transform(node, {
    action: "mask",
    find: "API_TOKEN, password",
  }).node;
  assert.equal(
    print(transform(masked, { action: "camel" }).node, ""),
    '[{"apiToken":"[hidden]","userId":42}]',
  );
});
test("pointer escaping and comparison account for row order", () => {
  assert.equal(pointer(["a/b", "~", 0]), "/a~1b/~0/0");
  const changes = compare(root('{"x":1,"y":2}'), root('{"z":4,"x":3}'));
  assert.deepEqual(
    changes.rows.map((e) => e.kind),
    ["Changed", "Removed", "Added"],
  );
  assert.equal(compare(root("[2,1]"), root("[1,2]")).total, 2);
  assert.equal(compare(root('{"x":1,"y":2}'), root('{"y":2,"x":1}')).total, 0);
});
test("CSV quoting and spreadsheet formula guards", () => {
  const r = root('[{"a":"=1+2","b":"hello, \\"you\\""},{"a":-3}]');
  assert.equal(
    convert(r, "CSV"),
    '"a","b"\r\n"\'=1+2","hello, ""you"""\r\n"-3",',
  );
  assert.throws(() => convert(root("{}"), "CSV"), /array/);
});
test("TypeScript and JSON Lines", () => {
  assert.equal(
    convert(root('[1,"x",true]'), "TypeScript"),
    "export type Payload = Array<number | string | boolean>\n",
  );
  assert.equal(convert(root('[{"a":1},{}]'), "JSON Lines"), '{"a":1}\n{}');
});
test("exact number spelling, negative zero and exponent survival", () => {
  const s = '{"id":9007199254740993,"value":-0,"rate":1.2300e+9}';
  assert.equal(compact(print(root(s))), s);
});
test("exact key rename rejects collisions and preserves arrays and strings", () => {
  assert.throws(
    () =>
      transform(root('{"user_id":1,"customer_id":2}'), {
        action: "rename",
        find: "user_id",
        replace: "customer_id",
      }),
    /Duplicate key/,
  );
  const src =
    '{"user_id":1,"note":"user_id in string","items":[{"user_id":2,"user_id_extra":3}]}';
  const res = transform(root(src), {
    action: "rename",
    find: "user_id",
    replace: "customer_id",
  });
  assert.equal(res.changes, 2);
  assert.deepEqual(res.paths, ["/user_id", "/items/0/user_id"]);
  assert.equal(
    print(res.node, ""),
    '{"customer_id":1,"note":"user_id in string","items":[{"customer_id":2,"user_id_extra":3}]}',
  );
});
test("JSON Pointer escaping and source span resolution", () => {
  const src = '{"a/b":{"~key":[false]}}';
  const r = root(src);
  assert.equal(pointer(["a/b", "~key", 0]), "/a~1b/~0key/0");
  const hit = resolvePointer(r, "/a~1b/~0key/0");
  assert.ok(hit);
  assert.equal(hit.node.raw, "false");
  assert.equal(src.slice(hit.start, hit.end), "false");
  const keyHit = resolvePointer(r, "/a~1b/~0key");
  assert.equal(src.slice(keyHit.start, keyHit.end), '"~key":[false]');
  assert.equal(resolvePointer(r, "/missing"), null);
});
test("command palette deterministic grammar and fuzzy search", () => {
  assert.deepEqual(parseCommand("highlight id, status"), {
    kind: "highlight",
    words: "id, status",
  });
  assert.deepEqual(parseCommand("mask email, token"), {
    kind: "mask",
    keys: "email, token",
  });
  assert.deepEqual(parseCommand("rename user_id to customer_id"), {
    kind: "rename",
    from: "user_id",
    to: "customer_id",
  });
  assert.deepEqual(parseCommand("go /orders/0/total"), {
    kind: "go",
    pointer: "/orders/0/total",
  });
  assert.deepEqual(parseCommand("sort keys"), { kind: "action", id: "sort" });
  assert.deepEqual(parseCommand("show graph"), {
    kind: "action",
    id: "view-graph",
  });
  assert.deepEqual(parseCommand("theme night"), {
    kind: "action",
    id: "theme-night",
  });
  assert.equal(parseCommand("rename only_one").kind, "incomplete");
  assert.equal(parseCommand("go no_slash").kind, "incomplete");
  assert.ok(fuzzyScore("fmt", "Format JSON") > 0);
  assert.equal(fuzzyScore("zzz", "Format JSON"), 0);
});
test("large array and long string performance", () => {
  const bigArray =
    "[" + Array.from({ length: 10000 }, (_, i) => i).join(",") + "]";
  const t0 = performance.now();
  const parsed = parse(bigArray);
  const formatted = print(parsed.root, "  ");
  assert.ok(parsed.root);
  assert.ok(formatted.length > 10000);
  assert.ok(performance.now() - t0 < 2000);
  const longStr = '"' + "x".repeat(50000) + '"';
  assert.equal(compact(longStr), longStr);
});
test("escape diagnostics point at the offending character across line endings", () => {
  for (const newline of ["\n", "\r", "\r\n"]) {
    const source = "[" + newline + '  "\\u12g4"]';
    const result = parse(source);
    assert.match(result.error, /Unicode escape/);
    assert.equal(result.at, source.indexOf("g"));
    assert.equal(result.line, 2);
    assert.equal(result.column, 8);
  }
  assert.equal(parse('"bad\\q"').at, 5);
  assert.equal(parse('"bad\nline"').at, 4);
  assert.equal(parse('"missing').at, 8);
  for (const source of ['"\\', '"\\u', '"\\u000', '"\\u000z"', '"\\v"'])
    assert.ok(parse(source).error);
});
test("boundary-sized documents preserve all characters and enforce container depth", () => {
  const source = '"' + "\\n".repeat((MAX - 2) / 2) + '"';
  assert.equal(compact(source), source);
  const nested = (depth, value) =>
    "[".repeat(depth) + value + "]".repeat(depth);
  assert.equal(compact(nested(128, "0")), nested(128, "0"));
  assert.equal(compact(nested(128, "")), nested(128, ""));
  assert.ok(parse(nested(129, "")).limit);
  const array = "[" + "0,".repeat(39998) + "0]";
  assert.equal(parse(array).count, 40000);
  assert.ok(parse(array.replace("[", "[0,")).limit);
});
test("pointers distinguish literal whitespace, fragments, slashes and empty names", () => {
  const r = root(
    '{"":0, "a":1, "a ":2, "a%20":3, "~1":4, "#/":5, "a~":6, "list":[7]}',
  );
  for (const [i, name] of ["", "a", "a ", "a%20", "~1", "#/", "a~"].entries())
    assert.equal(resolvePointer(r, pointer([name])).node.raw, String(i));
  assert.equal(resolvePointer(r, "#/a%20").node.raw, "2");
  assert.equal(resolvePointer(r, "#/%23~1").node.raw, "5");
  assert.equal(resolvePointer(r, "#").node, r);
  for (const bad of ["#/a%", "/a~", "/a~3", "/list/00", "/list/-", "/list/1"])
    assert.equal(resolvePointer(r, bad), null);
});
test("duplicate names survive printing and cannot silently overwrite a value", () => {
  const doc = '[{"id":1,"\\u0069d":2}]';
  const r = root(doc);
  assert.equal(print(r, ""), doc);
  assert.equal(resolvePointer(r, "/0/id"), null);
  assert.throws(() => compare(r, root("[]")), /duplicate keys/);
  assert.throws(() => convert(r, "CSV"), /duplicate keys/);
  assert.throws(
    () => transform(r, { action: "mask", find: "id" }),
    /duplicate keys/,
  );
});
test("transform handles acronym boundaries, escaped masked values and expansion limits", () => {
  const doc = '{"HTTPServerID":9007199254740993,"token":"[\\u0068idden]"}';
  const r = root(doc);
  for (const [action, expected] of [
    ["snake", "http_server_id"],
    ["kebab", "http-server-id"],
    ["camel", "httpServerId"],
  ])
    assert.equal(
      print(transform(r, { action }).node, ""),
      doc.replace("HTTPServerID", expected),
    );
  const masked = transform(r, { action: "mask", find: "token" });
  assert.equal(masked.changes, 0);
  assert.equal(print(masked.node, ""), doc);
  const input = root('[{"x":0},{"x":1}]');
  for (const action of ["keys", "rename"]) {
    assert.throws(
      () =>
        transform(input, {
          action,
          find: "x",
          replace: "a".repeat(MAX / 2 + 2),
        }),
      /size limit/,
    );
  }
});
test("comparison counts every difference while bounding the preview", () => {
  const name = "/".repeat(20000);
  const doc = (value) =>
    root(JSON.stringify({ [name]: Array(500).fill(value) }));
  const result = compare(doc(1), doc(2));
  assert.equal(result.total, 500);
  assert.equal(result.rows.length, 250);
  assert.ok(result.rows.every((row) => row.path.length < 2100));
  assert.equal(resolvePointer(doc(1), pointer([name, 0])).node.raw, "1");
  assert.equal(compare(root('"\\u0061"'), root('"a"')).total, 0);
  assert.equal(compare(root("1"), root("1.0")).total, 1);
});
