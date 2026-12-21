export const COMMAND_HELP = [
  {
    cmd: "highlight order_id, status",
    desc: "Highlight matching terms in both code panes",
  },
  {
    cmd: "mask email, token",
    desc: "Preview masking matching keys at any depth",
  },
  {
    cmd: "rename user_id to customer_id",
    desc: "Preview renaming exact object keys",
  },
  {
    cmd: "go /orders/0/total",
    desc: "Jump to a JSON Pointer in the input",
  },
  {
    cmd: "sort keys · show graph · theme night",
    desc: "Run workspace actions directly",
  },
];

export function parseCommand(raw) {
  const text = String(raw || "").trim();
  if (!text) return { kind: "empty" };
  if (text.length > 1024)
    return {
      kind: "incomplete",
      hint: "Commands can contain up to 1,024 characters.",
    };
  const lower = text.toLowerCase();

  if (lower === "clear highlight" || lower === "highlight clear") {
    return { kind: "highlight", words: "" };
  }

  if (/^highlight(?:\s|$)/i.test(text)) {
    const rest = text.slice(9).trim();
    if (!rest) {
      return {
        kind: "incomplete",
        hint: "Enter comma-separated words, e.g. highlight order_id, status",
      };
    }
    if (
      rest.length > 180 ||
      rest.split(",").filter((w) => w.trim()).length > 12
    )
      return {
        kind: "incomplete",
        hint: "Enter up to 12 terms and 180 characters.",
      };
    return { kind: "highlight", words: rest };
  }

  if (/^mask(?:\s|$)/i.test(text)) {
    const rest = text.slice(4).trim();
    if (!rest) {
      return {
        kind: "incomplete",
        hint: "Enter key names to mask, e.g. mask email, token",
      };
    }
    return { kind: "mask", keys: rest };
  }

  if (/^rename(?:\s|$)/i.test(text)) {
    const rest = text.slice(6).trim();
    const match = rest.match(
      /^(?:"([^"]+)"|'([^']+)'|([^\s"']+))\s+to\s+(?:"([^"]+)"|'([^']+)'|([^\s"']+))$/i,
    );
    if (!match) {
      return {
        kind: "incomplete",
        hint: "Try rename old_key to new_key",
      };
    }
    const from = match[1] ?? match[2] ?? match[3];
    const to = match[4] ?? match[5] ?? match[6];
    return { kind: "rename", from, to };
  }

  if (/^go(?:\s|$)/i.test(text)) {
    const ptr = text.slice(2).trim();
    if (!ptr) {
      return {
        kind: "incomplete",
        hint: "Enter a JSON Pointer, e.g. go /orders/0/total",
      };
    }
    if (
      ptr !== "$" &&
      ptr !== "#" &&
      !ptr.startsWith("/") &&
      !ptr.startsWith("#/")
    ) {
      return {
        kind: "incomplete",
        hint: "JSON Pointers must start with / (or $ for root), e.g. go /orders/0/total",
      };
    }
    return { kind: "go", pointer: ptr };
  }

  if (lower === "sort keys" || lower === "sort") {
    return { kind: "action", id: "sort" };
  }
  if (lower === "show graph" || lower === "view graph") {
    return { kind: "action", id: "view-graph" };
  }
  if (lower === "show tree" || lower === "view tree") {
    return { kind: "action", id: "view-tree" };
  }
  if (lower === "show code" || lower === "view code") {
    return { kind: "action", id: "view-code" };
  }
  if (lower === "theme night" || lower === "night theme") {
    return { kind: "action", id: "theme-night" };
  }
  if (lower === "theme day" || lower === "day theme") {
    return { kind: "action", id: "theme-day" };
  }

  return { kind: "search", query: text };
}

export function fuzzyScore(query, target) {
  const q = query.trim().toLowerCase();
  const t = target.toLowerCase();
  if (!q) return 1;
  if (t === q) return 1000;
  if (t.startsWith(q)) return 500 + (100 - t.length);
  const idx = t.indexOf(q);
  if (idx >= 0) return 300 - idx;

  let qi = 0;
  let score = 0;
  let streak = 0;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      qi++;
      streak++;
      score += 10 + streak * 4;
      if (
        ti === 0 ||
        t[ti - 1] === " " ||
        t[ti - 1] === "-" ||
        t[ti - 1] === "_"
      ) {
        score += 15;
      }
    } else {
      streak = 0;
    }
  }
  return qi === q.length ? score : 0;
}
