import { useMemo, useState, useRef, useLayoutEffect, useEffect } from "react";
import {
  Search,
  ChevronRight,
  Copy,
  ChevronsDownUp,
  ArrowUpLeft,
  Minus,
  Plus,
  Scan,
  Boxes,
  Brackets,
  Crosshair,
  Braces,
} from "lucide-react";
import { pointer, print, resolvePointer } from "./json";
const short = (s, max = 90) => (s.length > max ? s.slice(0, max) + "…" : s);
const summary = (n) =>
  n.children
    ? n.type === "array"
      ? "[" + n.children.length + "]"
      : "{" + n.children.length + "}"
    : short(n.raw);
const samePath = (a, b) =>
  Array.isArray(a) &&
  Array.isArray(b) &&
  a.length === b.length &&
  a.every((v, i) => v === b[i]);
const isPrefix = (prefix, full) =>
  Array.isArray(prefix) &&
  Array.isArray(full) &&
  prefix.length < full.length &&
  prefix.every((v, i) => v === full[i]);

// RFC 6901 assigns the empty string to the root. "/" denotes the empty key.
function copyPointer(copy, path) {
  return copy(
    pointer(path),
    path.length ? "Pointer copied" : "Root pointer copied (empty string)",
  );
}

export function InspectBar({ root, selectedPath, copy, onViewInput }) {
  if (!selectedPath || !root) return null;
  const ptr = pointer(selectedPath);
  const resolved = resolvePointer(root, ptr);
  if (!resolved) return null;
  const { node } = resolved;
  return (
    <div className="inspect-bar" role="region" aria-label="Selected item">
      <span className="inspect-crumb" title={ptr || "$"}>
        {ptr || "$"}
      </span>
      <div className="inspect-actions">
        <button
          type="button"
          onClick={() => copyPointer(copy, selectedPath)}
          title="Copy JSON Pointer"
        >
          <Copy size={12} />
          Path
        </button>
        <button
          type="button"
          onClick={() =>
            copy(
              node.type === "string" ? node.value : print(node, ""),
              "Value copied",
            )
          }
          title="Copy value"
        >
          <Braces size={12} />
          Value
        </button>
        {onViewInput && (
          <button
            type="button"
            className="inspect-jump"
            onClick={() => onViewInput(resolved.start, resolved.end)}
            title="Jump to input"
          >
            <Crosshair size={12} />
            Input
          </button>
        )}
      </div>
    </div>
  );
}

function TreeRow({ label, path, node, span, copy, inspect, selectedPath }) {
  const isSel = samePath(path, selectedPath);
  const hasSelectedDescendant = isPrefix(path, selectedPath);
  const [open, toggle] = useState(
      path.length === 0 ||
        hasSelectedDescendant ||
        (path.length === 1 && node.children?.length <= 12),
    ),
    [offset, setOffset] = useState(0);
  const selectedIndex =
    hasSelectedDescendant && node.children
      ? node.children.findIndex(
          (entry) => entry.key === selectedPath[path.length],
        )
      : -1;
  const rowRef = useRef();
  useLayoutEffect(() => {
    if (selectedIndex !== -1) {
      toggle(true);
      setOffset(Math.floor(selectedIndex / 100) * 100);
    }
  }, [selectedIndex]);
  const start = node.children?.length > offset ? offset : 0;
  useEffect(() => {
    if (isSel && rowRef.current) {
      rowRef.current.scrollIntoView({ block: "nearest" });
    }
  }, [isSel]);
  const id = pointer(path);
  const targetSpan = span || { from: node.start, to: node.end };
  return (
    <div className="branch">
      <div className={"leaf" + (isSel ? " selected" : "")} ref={rowRef}>
        <button
          onClick={() => {
            if (node.children) toggle(!open);
            inspect(path, node, targetSpan);
          }}
          aria-expanded={node.children ? open : undefined}
          title={node.children ? "Expand or collapse" : "Inspect in input"}
        >
          {node.children ? (
            <ChevronRight className={open ? "rotated" : ""} size={14} />
          ) : (
            <i />
          )}
          <b className="tok-key">{label}</b>
          <span className={"tok-" + node.type} title={node.raw}>
            {summary(node)}
          </span>
        </button>
        <button
          title="Jump to input"
          onClick={() => inspect(path, node, targetSpan, { focus: true })}
        >
          <Crosshair size={14} />
        </button>
        <button
          title={"Copy JSON Pointer " + (id || "$")}
          onClick={() => copyPointer(copy, path)}
        >
          <Copy size={13} />
        </button>
      </div>
      {open && node.children && (
        <div className="descendants">
          {start > 0 && (
            <button className="more" onClick={() => setOffset(start - 100)}>
              Previous 100
            </button>
          )}
          {node.children
            .slice(start, start + 100)
            .map(({ node: n, key, keyStart }, i) => (
              <TreeRow
                key={i + start}
                label={JSON.stringify(key)}
                path={[...path, key]}
                node={n}
                span={{ from: keyStart ?? n.start, to: n.end }}
                copy={copy}
                inspect={inspect}
                selectedPath={selectedPath}
              />
            ))}
          {node.children.length > start + 100 && (
            <button className="more" onClick={() => setOffset(start + 100)}>
              Show more
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function Tree({
  root,
  copy,
  inspect,
  selectedPath,
  onViewInput,
  clearSelection,
}) {
  const [term, query] = useState(""),
    [rev, reset] = useState(0);
  const found = useMemo(() => {
    if (!term) return null;
    const rows = [],
      q = term.toLowerCase();
    function search(node, path, span) {
      if (rows.length >= 100) return;
      if (
        String(path.at(-1) ?? "$")
          .toLowerCase()
          .includes(q) ||
        (!node.children && node.value.toLowerCase().includes(q))
      )
        rows.push({ node, path, span });
      node.children?.forEach((row) =>
        search(row.node, [...path, row.key], {
          from: row.keyStart ?? row.node.start,
          to: row.node.end,
        }),
      );
    }
    search(root, [], { from: root.start, to: root.end });
    return rows;
  }, [term, root]);
  return (
    <div className="tree explore">
      <div className="explore-bar">
        <Search size={15} />
        <input
          placeholder="Find a key or value"
          aria-label="Find a key or value"
          value={term}
          onChange={(e) => query(e.target.value)}
        />
        {found && (
          <small>
            {found.length === 100 ? "First 100" : found.length + " found"}
          </small>
        )}
        <button
          onClick={() => {
            query("");
            clearSelection();
            reset(rev + 1);
          }}
          title="Reset tree"
        >
          <ChevronsDownUp size={16} />
        </button>
      </div>
      <InspectBar
        root={root}
        selectedPath={selectedPath}
        copy={copy}
        onViewInput={onViewInput}
      />
      <div className="scroll-tree">
        {found ? (
          found.length ? (
            found.map(({ node, path, span }, i) => (
              <TreeRow
                key={term + i}
                label={pointer(path) || "$"}
                {...{ node, path, span, copy, inspect, selectedPath }}
              />
            ))
          ) : (
            <p>No matching keys or values.</p>
          )
        ) : (
          <TreeRow
            key={rev}
            {...{ copy, inspect, selectedPath }}
            node={root}
            label="$"
            path={[]}
          />
        )}
      </div>
    </div>
  );
}

// The graph shows one record and a page of its direct child records.
// Drilling in changes the graph root. The breadcrumb always points into the original JSON.
const PAGE = 8,
  cardW = 226,
  childX = 290;
function Card({
  label,
  node,
  style,
  page = 0,
  paginate,
  drill,
  inspectSpan,
  rowClick,
  selectedKey,
}) {
  const entries = node.children || [{ key: "value", node }];
  const Icon = node.type === "array" ? Brackets : Boxes;
  return (
    <div className="graph-card" style={style}>
      <button
        className="card-title"
        onClick={() => (drill ? drill() : inspectSpan())}
        title={drill ? "Explore " + label : "Inspect in input"}
      >
        <Icon size={16} />
        <strong>{label}</strong>
        <em>{node.children?.length ?? node.type}</em>
        {drill && <ChevronRight size={15} />}
      </button>
      {entries
        .slice(page * PAGE, (page + 1) * PAGE)
        .map(({ key, node: n, keyStart }, i) => (
          <button
            key={i}
            className={"field" + (key === selectedKey ? " selected" : "")}
            onClick={() =>
              node.children
                ? rowClick(key, n, { from: keyStart ?? n.start, to: n.end })
                : inspectSpan()
            }
            title={String(key) + " · " + (n.raw || "Explore branch")}
          >
            <b>{String(key) || '""'}</b>
            <span className={"tok-" + n.type}>{summary(n)}</span>
            {n.children && <i />}
          </button>
        ))}
      {entries.length > PAGE &&
        (paginate ? (
          <div className="paging">
            <button disabled={!page} onClick={() => paginate(page - 1)}>
              Prev
            </button>
            {page + 1} / {Math.ceil(entries.length / PAGE)}
            <button
              disabled={(page + 1) * PAGE >= entries.length}
              onClick={() => paginate(page + 1)}
            >
              Next
            </button>
          </div>
        ) : (
          <button className="more" onClick={drill}>
            Show all {entries.length}
          </button>
        ))}
    </div>
  );
}
export function Graph({
  root,
  inspect,
  copy,
  selectedPath,
  onViewInput,
  clearSelection,
}) {
  const [steps, setSteps] = useState([]),
    [page, paginate] = useState(0),
    [zoom, setZoom] = useState(null),
    [size, resize] = useState({ w: 600, h: 300 });
  const viewport = useRef(),
    drag = useRef();
  useLayoutEffect(() => {
    if (!selectedPath) return;
    const res = resolvePointer(root, pointer(selectedPath));
    if (!res) return;
    // Keep an already visible child field in context. Otherwise move the
    // graph and its page to reveal selections from Tree or the palette.
    if (isPrefix(steps, selectedPath)) {
      const index = children.findIndex(
        ({ key }) => key === selectedPath[steps.length],
      );
      if (index !== -1) {
        if (selectedPath.length === steps.length + 1) return;
        if (
          selectedPath.length === steps.length + 2 &&
          !res.node.children &&
          children[index].node.children
            ?.slice(0, PAGE)
            .some(({ key }) => key === selectedPath.at(-1))
        )
          return;
      }
    }
    const targetSteps = res.node.children
      ? selectedPath
      : selectedPath.slice(0, -1);
    if (!samePath(steps, targetSteps)) navigate(targetSteps);
    if (selectedPath.length > targetSteps.length) {
      const parent = resolvePointer(root, pointer(targetSteps)).node;
      const idx = parent.children.findIndex(
        (e) => e.key === selectedPath.at(-1),
      );
      paginate(Math.floor(idx / PAGE));
    }
  }, [selectedPath, root]);
  let node = root;
  for (const key of steps)
    node = node?.children?.find((e) => e.key === key)?.node;
  useLayoutEffect(() => {
    if (!node) {
      setSteps([]);
      paginate(0);
    } else if (page && (!node.children || node.children.length <= page * PAGE))
      paginate(0);
  }, [node, page]);
  node = node || root;
  useLayoutEffect(() => {
    const o = new ResizeObserver(([{ contentRect: r }]) =>
      resize({ w: r.width, h: r.height }),
    );
    o.observe(viewport.current);
    return () => o.disconnect();
  }, []);
  const children = (node.children || []).slice(PAGE * page, PAGE * (page + 1));
  let y = 0;
  const cards = [];
  const cardHeight = (n) =>
    40 +
    28 * Math.min(PAGE, n.children?.length ?? 1) +
    (n.children?.length > PAGE ? 32 : 0);
  children.forEach(({ node: n, key, keyStart }, i) => {
    if (n.children) {
      cards.push({ top: y, n, key, keyStart, i });
      y += cardHeight(n) + 20;
    }
  });
  const w = cards.length ? childX + cardW : cardW,
    h = Math.max(cardHeight(node), y - 20),
    top = (h - cardHeight(node)) / 2;
  const scale =
    zoom ?? Math.max(0.68, Math.min(1, (size.w - 32) / w, (size.h - 28) / h));
  const navigate = (path) => {
    setSteps(path);
    paginate(0);
    setZoom(null);
    viewport.current?.scrollTo(0, 0);
  };
  const zoomBy = (x) => setZoom(Math.max(0.35, Math.min(2, scale + x)));
  const selectedKey = (path) =>
    selectedPath?.length === path.length + 1 && isPrefix(path, selectedPath)
      ? selectedPath.at(-1)
      : undefined;
  const rowClick = (path) => (k, n, span) => {
    const next = [...path, k];
    inspect(next, n, span);
    if (n.children) navigate(next);
  };
  return (
    <div className="explore graph">
      <div className="explore-bar">
        <button
          title="Parent"
          disabled={!steps.length}
          onClick={() => navigate(steps.slice(0, -1))}
        >
          <ArrowUpLeft size={16} />
        </button>
        <button
          className="crumb"
          onClick={() => copyPointer(copy, steps)}
          title="Copy JSON Pointer"
        >
          {"$" + pointer(steps)} <Copy size={13} />
        </button>
        <button title="Zoom out" onClick={() => zoomBy(-0.1)}>
          <Minus size={15} />
        </button>
        <small>{Math.round(scale * 100)}%</small>
        <button title="Zoom in" onClick={() => zoomBy(0.1)}>
          <Plus size={15} />
        </button>
        <button
          title="Reset view"
          onClick={() => {
            clearSelection();
            navigate([]);
          }}
        >
          <Scan size={16} />
        </button>
      </div>
      <InspectBar
        root={root}
        selectedPath={selectedPath}
        copy={copy}
        onViewInput={onViewInput}
      />
      <div
        className="canvas"
        ref={viewport}
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse" || e.target.closest("button")) return;
          const el = e.currentTarget;
          el.setPointerCapture(e.pointerId);
          drag.current = [e.clientX + el.scrollLeft, e.clientY + el.scrollTop];
        }}
        onPointerMove={(e) => {
          if (drag.current)
            e.currentTarget.scrollTo(
              drag.current[0] - e.clientX,
              drag.current[1] - e.clientY,
            );
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      >
        <div
          style={{
            width: w * scale,
            height: h * scale,
            position: "relative",
            margin: "auto",
            flexShrink: 0,
            overflow: "clip",
          }}
        >
          <div
            style={{
              transform: "scale(" + scale + ")",
              transformOrigin: "top left",
              width: w,
              height: h,
              position: "relative",
            }}
          >
            <svg width={w} height={h} className="edges">
              {cards.map((c, i) => {
                const a = top + 54 + c.i * 28,
                  b = c.top + 20;
                return (
                  <path
                    key={i}
                    d={"M224 " + a + " C260 " + a + " 256 " + b + " 292 " + b}
                  />
                );
              })}
            </svg>
            <Card
              node={node}
              label={String(steps.at(-1) ?? "Root") || '""'}
              style={{ top, left: 0 }}
              page={page}
              paginate={paginate}
              selectedKey={selectedKey(steps)}
              inspectSpan={() =>
                inspect(steps, node, { from: node.start, to: node.end })
              }
              rowClick={rowClick(steps)}
            />
            {cards.map((c) => (
              <Card
                key={c.i}
                style={{ top: c.top, left: childX }}
                node={c.n}
                label={String(c.key) || '""'}
                selectedKey={selectedKey([...steps, c.key])}
                rowClick={rowClick([...steps, c.key])}
                drill={() => {
                  inspect([...steps, c.key], c.n, {
                    from: c.keyStart ?? c.n.start,
                    to: c.n.end,
                  });
                  navigate([...steps, c.key]);
                }}
                inspectSpan={() =>
                  inspect([...steps, c.key], c.n, {
                    from: c.keyStart ?? c.n.start,
                    to: c.n.end,
                  })
                }
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
