// Keep numeric and string spellings intact. No conversion through binary floats.
export const MAX = 1024 * 1024;
export const samples = {
  Bracify: `{
  "project": "Bracify",
  "version": "1.0.0",
  "active": true,
  "tools": ["format", "minify", "validate"],
  "settings": {
    "theme": "light", "indent": 2
  },
  "author": "RHLIVERSE"
}`,
  "Flight log":
    '[\n  {"flight": "A01", "city": "Kyoto", "altitude": 1820},\n  {"flight": "B02", "city": "Lisbon", "altitude": 2410},\n  {"flight": "C03", "city": "Chennai", "altitude": 1150}\n]',
  "API response":
    '{\n  "status": 200,\n  "results": [\n    {"user_id": 9007199254740993, "name": "Luna", "token": "example"},\n    {"user_id": 9007199254740995, "name": "Kai", "token": "sample"}\n  ],\n  "next": null\n}',
  "Find the error":
    '{\n  "city": "Tokyo",\n  "weather": "sunny",\n  "clouds": [1, 2, 3,]\n}',
};
export const first = Object.values(samples)[0];
export const pointer = (path) =>
  path
    .map(
      (part) => "/" + String(part).replaceAll("~", "~0").replaceAll("/", "~1"),
    )
    .join("");
export function resolvePointer(root, rawPointer) {
  if (!root) return null;
  // Whitespace is significant in property names. Only URI fragments use
  // percent encoding. A plain pointer can contain literal percent signs.
  let normalized = String(rawPointer ?? "");
  if (!normalized || normalized === "$" || normalized === "#") {
    return { node: root, path: [], start: root.start, end: root.end };
  }
  if (normalized.startsWith("#")) {
    try {
      normalized = decodeURIComponent(normalized.slice(1));
    } catch {
      return null;
    }
  }
  if (!normalized.startsWith("/") || /~(?![01])/.test(normalized)) return null;
  const segments = normalized
    .slice(1)
    .split("/")
    .map((s) => s.replaceAll("~1", "/").replaceAll("~0", "~"));
  let current = root;
  const path = [];
  let keyStart;
  let keyEnd;
  for (const seg of segments) {
    if (!current.children) return null;
    if (current.type === "array") {
      if (!/^(0|[1-9]\d*)$/.test(seg)) return null;
      const idx = Number(seg);
      const entry = current.children[idx];
      if (!entry) return null;
      path.push(idx);
      keyStart = undefined;
      keyEnd = undefined;
      current = entry.node;
    } else {
      const matches = current.children.filter((e) => e.key === seg);
      if (matches.length !== 1) return null;
      const [entry] = matches;
      path.push(seg);
      keyStart = entry.keyStart;
      keyEnd = entry.keyEnd;
      current = entry.node;
    }
  }
  return {
    node: current,
    path,
    start: keyStart ?? current.start,
    end: current.end,
    keyStart,
    keyEnd,
  };
}
export function parse(text) {
  let i = 0,
    count = 0,
    duplicates = 0,
    maxDepth = 0;
  const literal =
    /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/y;
  const fail = (msg, limit = false) => {
    throw Object.assign(new Error(msg), { limit });
  };
  function gap() {
    while (i < text.length && " \t\r\n".includes(text[i])) i++;
  }
  // Scan the original text to pinpoint a bad escape or a missing quote.
  // JSON.parse decodes strings only, so numbers never lose precision.
  function readString() {
    const start = i++;
    while (i < text.length) {
      if (text[i] === '"') {
        const raw = text.slice(start, ++i);
        return { type: "string", raw, value: JSON.parse(raw) };
      }
      if (text.charCodeAt(i) < 32)
        fail("Escape control characters inside a string.");
      if (text[i++] !== "\\") continue;
      if (text[i] === "u") {
        i++;
        for (let digit = 0; digit < 4; digit++, i++) {
          if (i === text.length || !/[\da-fA-F]/.test(text[i]))
            fail("A Unicode escape needs four hexadecimal digits.");
        }
      } else {
        if (i === text.length || !'"\\/bfnrt'.includes(text[i]))
          fail("Invalid escape sequence in a string.");
        i++;
      }
    }
    fail("Expected a closing double quote.");
  }
  function token() {
    if (text[i] === '"') return readString();
    literal.lastIndex = i;
    const match = literal.exec(text);
    if (!match) fail("Expected a JSON value here.");
    i = literal.lastIndex;
    const raw = match[0];
    const type =
      raw === "null"
        ? "null"
        : raw === "true" || raw === "false"
          ? "boolean"
          : "number";
    return { type, raw, value: raw };
  }
  function read(depth) {
    if (++count > 40000)
      fail("This document exceeds the 40,000-value limit.", true);
    maxDepth = Math.max(depth, maxDepth);
    gap();
    const start = i,
      obj = text[i] === "{";
    if (!obj && text[i] !== "[") return { start, ...token(), end: i };
    if (depth >= 128) fail("Nesting exceeds the 128-level limit.", true);
    const end = obj ? "}" : "]",
      children = [],
      seen = new Set();
    i++;
    gap();
    if (text[i] !== end) {
      while (true) {
        let key = children.length,
          quoted,
          keyStart,
          keyEnd;
        if (obj) {
          if (text[i] !== '"')
            fail("Expected a property name in double quotes.");
          keyStart = i;
          const name = readString();
          keyEnd = i;
          quoted = name.raw;
          key = name.value;
          if (seen.has(key)) duplicates++;
          seen.add(key);
          gap();
          if (text[i] !== ":") fail("Expected “:” after the property name.");
          i++;
        }
        children.push({ key, quoted, keyStart, keyEnd, node: read(depth + 1) });
        gap();
        if (text[i] === end) break;
        if (text[i] !== ",") fail("Expected a comma or “" + end + "” here.");
        i++;
        gap();
        if (text[i] === end)
          fail("Remove the trailing comma before “" + end + "”.");
      }
    }
    i++;
    return { type: obj ? "object" : "array", start, end: i, children };
  }
  try {
    if (text.length > MAX)
      fail("Input exceeds the 1,048,576 character limit.", true);
    gap();
    if (i === text.length) return { empty: true };
    const root = read(0);
    gap();
    if (i !== text.length) fail("Unexpected text after the JSON value.");
    if (duplicates) root.duplicates = duplicates;
    return { root, duplicates, count, maxDepth };
  } catch (e) {
    let line = 1,
      lineStart = 0;
    for (let k = 0; k < i; k++) {
      if (text[k] === "\r" || text[k] === "\n") {
        if (text[k] === "\r" && k + 1 < i && text[k + 1] === "\n") k++;
        line++;
        lineStart = k + 1;
      }
    }
    return {
      error: e.message,
      limit: e.limit,
      at: i,
      line,
      column: i - lineStart + 1,
    };
  }
}
export function print(node, indent = "  ", sort = false) {
  let size = 0;
  const parts = [];
  function put(s) {
    size += s.length;
    if (size > MAX * 2)
      throw new Error(
        "Formatted output exceeds 2 Mi characters. Try Minify or a smaller indent.",
      );
    parts.push(s);
  }
  function emit(n, d) {
    if (!n.children) return put(n.raw);
    const obj = n.type === "object";
    const entries =
      obj && sort
        ? [...n.children].sort((a, b) =>
            a.key < b.key ? -1 : a.key > b.key ? 1 : 0,
          )
        : n.children;
    put(obj ? "{" : "[");
    entries.forEach(({ quoted, node: child }, i) => {
      if (i) put(",");
      if (indent) put("\n" + indent.repeat(d + 1));
      if (obj) put(quoted + (indent ? ": " : ":"));
      emit(child, d + 1);
    });
    if (indent && entries.length) put("\n" + indent.repeat(d));
    put(obj ? "}" : "]");
  }
  emit(node, 0);
  return parts.join("");
}

function requireUniqueKeys(root) {
  if (root.duplicates) throw new Error("Resolve duplicate keys first.");
}

// A single very long parent key can appear in hundreds of preview rows.
// Limit the display only. The source and navigable JSON Pointers stay exact.
function previewPath(path) {
  return pointer(
    path.map((part) =>
      typeof part === "string" && part.length > 1024
        ? part.slice(0, 512) + "…" + part.slice(-512)
        : part,
    ),
  );
}

export function transform(root, { action, find = "", replace = "" }) {
  requireUniqueKeys(root);
  let changes = 0,
    budget = MAX;
  const paths = [];
  const recordPath = (path) => {
    if (paths.length < 100) paths.push(previewPath(path) || "$");
  };
  const words =
    action === "mask" &&
    new Set(
      find
        .split(",")
        .map((x) => x.trim().toLowerCase())
        .filter(Boolean),
    );
  const reserve = (hits) => {
    budget -= hits * Math.max(replace.length - find.length, 0);
    if (budget < 0) throw new Error("Replacement would exceed the size limit.");
  };
  const rename = (str) => {
    if (action === "rename") {
      if (str !== find) return str;
      reserve(1);
      return replace;
    }
    if (action === "keys" || action === "strings") {
      if (!find) return str;
      let where = 0,
        hits = 0;
      while ((where = str.indexOf(find, where)) >= 0) {
        hits++;
        where += find.length;
      }
      if (!hits) return str;
      reserve(hits);
      return str.replaceAll(find, () => replace);
    }
    if (action === "mask") return str;
    const list = str
      .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .split(/[\s_-]+/)
      .filter(Boolean);
    if (!list.length) return str;
    return list
      .map((word, i) => {
        const w = word.toLowerCase();
        return action === "camel" && i ? w[0].toUpperCase() + w.slice(1) : w;
      })
      .join(action === "snake" ? "_" : action === "kebab" ? "-" : "");
  };
  function walk(n, path) {
    if (!n.children) {
      if (action !== "strings" || n.type !== "string") return n;
      const value = rename(n.value);
      if (value === n.value) return n;
      changes++;
      recordPath(path);
      return { ...n, raw: JSON.stringify(value), value };
    }
    const keys = new Set();
    return {
      ...n,
      children: n.children.map((entry) => {
        const e = { ...entry };
        const childPath = [...path, entry.key];
        if (typeof e.key === "string") {
          if (action !== "strings") {
            const key = rename(e.key);
            if (key !== e.key) {
              changes++;
              recordPath(childPath);
              e.key = key;
              e.quoted = JSON.stringify(key);
            }
          }
          if (keys.has(e.key))
            throw new Error(
              "Duplicate key “" +
                e.key +
                "” at " +
                (previewPath(path) || "$") +
                ". Choose a different replacement.",
            );
          keys.add(e.key);
          if (action === "mask" && words.has(e.key.toLowerCase())) {
            if (e.node.type !== "string" || e.node.value !== "[hidden]") {
              changes++;
              recordPath(childPath);
              e.node = { type: "string", raw: '"[hidden]"', value: "[hidden]" };
            }
            return e;
          }
        }
        e.node = walk(e.node, childPath);
        return e;
      }),
    };
  }
  const node = walk(root, []);
  return { node, changes, paths };
}

// Compare object keys independently of order. Array positions are significant.
export function compare(a, b) {
  requireUniqueKeys(a);
  requireUniqueKeys(b);
  const rows = [];
  let total = 0;
  function walk(x, y, path) {
    if (x && y && x.type === y.type) {
      if (x.children) {
        const left = new Map(x.children.map((e) => [e.key, e.node])),
          right = new Map(y.children.map((e) => [e.key, e.node]));
        for (const key of new Set([...left.keys(), ...right.keys()]))
          walk(left.get(key), right.get(key), [...path, key]);
        return;
      }
      if (x.value === y.value) return;
    }
    total++;
    if (rows.length < 250)
      rows.push({
        path: previewPath(path),
        kind: !x ? "Added" : !y ? "Removed" : "Changed",
        before: x && print(x, ""),
        after: y && print(y, ""),
      });
  }
  walk(a, b, []);
  return { rows, total };
}
export function convert(root, format) {
  requireUniqueKeys(root);
  if (format === "JSON Lines") {
    if (root.type !== "array")
      throw new Error(
        "Use an array for JSON Lines. Try the Flight log sample.",
      );
    return root.children.map(({ node }) => print(node, "")).join("\n");
  }
  if (format === "CSV") {
    if (
      root.type !== "array" ||
      !root.children.length ||
      root.children.some((c) => c.node.type !== "object")
    )
      throw new Error(
        "CSV needs a non-empty array of objects. Try the Flight log sample.",
      );
    const cols = [
      ...new Set(
        root.children.flatMap((e) => e.node.children.map((c) => c.key)),
      ),
    ];
    if (!cols.length || cols.length * root.children.length > 100000)
      throw new Error(
        "CSV needs at least one column and at most 100,000 cells.",
      );
    // Quote cells and prefix potentially active spreadsheet text.
    const cell = (s, safeNumber = false) =>
      '"' +
      (!safeNumber && /^(?:\s*[=+@-]|[\t\r\n])/.test(s) ? "'" : "") +
      s.replaceAll('"', '""') +
      '"';
    return [
      cols.map((x) => cell(x)).join(","),
      ...root.children.map(({ node }) => {
        const row = new Map(node.children.map((e) => [e.key, e.node]));
        return cols
          .map((k) => {
            const v = row.get(k);
            return v
              ? cell(
                  v.type === "string" ? v.value : print(v, ""),
                  v.type === "number",
                )
              : "";
          })
          .join(",");
      }),
    ].join("\r\n");
  }
  function infer(n) {
    if (n.type === "array")
      return (
        "Array<" +
        ([...new Set(n.children.map((e) => infer(e.node)))].join(" | ") ||
          "unknown") +
        ">"
      );
    if (n.type === "object")
      return (
        "{ " +
        n.children.map((e) => e.quoted + ": " + infer(e.node)).join(", ") +
        " }"
      );
    return n.type;
  }
  return "export type Payload = " + infer(root) + "\n";
}
