import { createRoot } from "react-dom/client";
import { useState, useEffect, useMemo, useRef, memo } from "react";
import {
  ArrowLeft,
  WandSparkles,
  Minimize2,
  ArrowDownAZ,
  ArrowRightLeft,
  GitCompareArrows,
  Braces,
  Keyboard,
  Settings,
  Moon,
  Sun,
  ChevronDown,
  Expand,
  Shrink,
  FileUp,
  FlaskConical,
  Trash2,
  Search,
  Copy,
  Code2,
  Network,
  ListTree,
  Download,
  Check,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Clipboard,
  Replace,
  IndentIncrease,
  Undo2,
  Maximize2,
  FileJson2,
} from "lucide-react";
import { undo } from "@codemirror/commands";
import Editor from "./Editor";
import { Graph, Tree } from "./Explore";
import { Dialog, mod, saveFile } from "./Dialogs";
import { parse, print, first, MAX } from "./json";
import JsonWorker from "./worker.js?worker&inline";
import "./styles.css";
import { Landing, Brand } from "./Landing";
import "./edition.css";
import "./airship.css";

const WORKER_THRESHOLD = 16384;
const presets = {
  indent: "  ",
  design: "Airship",
  accent: "Violet",
  accents: { Airship: "Violet", Editorial: "Vermilion" },
  wrap: true,
  font: 14,
  words: "",
  night: false,
  motion: true,
};
function initialOptions() {
  try {
    const stored = JSON.parse(localStorage.getItem("bracify:dual:prefs"));
    if (!stored) return presets;
    const next = {
      ...presets,
      accents: { ...presets.accents },
    };
    for (const key of ["motion", "wrap", "night"]) {
      if (typeof stored[key] === "boolean") next[key] = stored[key];
    }
    if (["  ", "    ", "\t"].includes(stored.indent))
      next.indent = stored.indent;
    if ([12, 13, 14, 15, 16, 18, 20].includes(stored.font))
      next.font = stored.font;
    for (const design of Object.keys(next.accents)) {
      if (stored.design === design) next.design = design;
      const accent = stored.accents?.[design];
      if (["Vermilion", "Ocean", "Rose", "Forest", "Violet"].includes(accent))
        next.accents[design] = accent;
    }
    next.accent = next.accents[next.design];
    return next;
  } catch {
    return presets;
  }
}
function Tool({ icon: Icon, label, children, className = "", ...props }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={(children ? "tool " : "icon ") + className}
      {...props}
    >
      <Icon size={17} aria-hidden="true" />
      {children}
    </button>
  );
}
const Stats = memo(function Stats({ text }) {
  let lines = text ? 1 : 0;
  for (let i = text.indexOf("\n"); i !== -1; i = text.indexOf("\n", i + 1))
    lines++;
  return (
    <span className="stats">
      {lines.toLocaleString()} {lines === 1 ? "line" : "lines"} <i />{" "}
      {text.length.toLocaleString()} chars <i />{" "}
      {new Blob([text]).size.toLocaleString()} B
    </span>
  );
});
function useDocument(source, indent, sort) {
  const [workerFailed, setWorkerFailed] = useState(false);
  const [response, setResponse] = useState(null);
  const background =
    !workerFailed && source.length >= WORKER_THRESHOLD && source.length <= MAX;
  const request = useMemo(
    () => ({ source, indent, sort }),
    [source, indent, sort],
  );
  const local = useMemo(
    () => (background ? null : parse(source)),
    [source, background],
  );
  const rendered = useMemo(() => {
    if (!local?.root) return {};
    try {
      return { text: print(local.root, indent, sort && !local.duplicates) };
    } catch (e) {
      return { error: e.message };
    }
  }, [local, indent, sort]);

  useEffect(() => {
    if (!background) {
      setResponse(null);
      return;
    }
    // Stop obsolete work as soon as the input changes. Never export a previous
    // document while the latest request is still pending.
    let worker;
    function fallback(event) {
      event?.preventDefault();
      worker?.terminate();
      setWorkerFailed(true);
    }
    const timer = setTimeout(() => {
      try {
        worker = new JsonWorker();
        worker.onerror = worker.onmessageerror = fallback;
        worker.onmessage = ({ data }) => {
          worker.terminate();
          setResponse({ request, ...data });
        };
        worker.postMessage(request);
      } catch {
        fallback();
      }
    }, 30);
    return () => {
      clearTimeout(timer);
      worker?.terminate();
    };
  }, [request, background]);

  if (!background) return { result: local, rendered };
  if (response?.request === request) return response;
  return { result: {}, rendered: {}, parsing: true };
}
function Sky() {
  return (
    <div className="sky" aria-hidden="true">
      <div className="sky-image day" />
      <div className="sky-image night" />
      {[
        ["48%", 31, 0],
        ["57%", 58, 2],
        ["89%", 27, 1],
        ["84%", 54, 3],
        ["41%", 12, 2.7],
        ["93%", 14, 4],
      ].map(([x, y, d]) => (
        <i
          key={x}
          className="star"
          style={{ left: x, top: y + "%", animationDelay: "-" + d + "s" }}
        />
      ))}
    </div>
  );
}
function App() {
  const [inStudio, enter] = useState(location.hash === "#formatter");
  const [visited, visit] = useState(inStudio);
  const requested = useRef(null);
  useEffect(() => {
    function route() {
      const studio = location.hash === "#formatter";
      if (studio) visit(true);
      else {
        open("");
        full(false);
        expand(false);
        notify("");
      }
      enter(studio);
    }
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, []);
  useEffect(() => {
    document.title = inStudio
      ? "JSON Formatter — Bracify"
      : "Bracify — Format, validate and explore JSON";
    if (inStudio) {
      window.scrollTo(0, 0);
      document.querySelector(".app main h1")?.focus({ preventScroll: true });
      if (requested.current !== null) {
        const incoming = requested.current;
        requested.current = null;
        apply(incoming.text, "Opened from playground");
        sort(incoming.mode === "Sort keys");
        minify(incoming.mode === "Minify");
      }
    } else if (location.hash === "#home" || !location.hash) {
      window.scrollTo(0, 0);
      if (visited)
        document.querySelector(".landing h1")?.focus({ preventScroll: true });
    } else document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [inStudio]);
  function transfer(text, mode) {
    if (
      source &&
      source !== first &&
      text !== source &&
      !window.confirm(
        "Replace the current formatter input with this example? You can undo this change in the editor.",
      )
    )
      return;
    requested.current = { text, mode };
    location.hash = "formatter";
  }
  const [options, setOptions] = useState(initialOptions),
    [source, edit] = useState(first),
    [view, show] = useState("Code");
  const [minified, minify] = useState(false),
    [sorted, sort] = useState(false),
    [panel, open] = useState(""),
    [fallback, manual] = useState("");
  const [focus, full] = useState(false),
    [wide, expand] = useState(false),
    [toast, notify] = useState(""),
    [copied, tick] = useState(false);
  const [drag, setDrag] = useState(false);
  const [selectedPath, setSelectedPath] = useState(null);
  const [returnView, setReturnView] = useState("");
  const input = useRef(),
    output = useRef(),
    file = useRef(),
    timer = useRef(),
    workspace = useRef(),
    outputPane = useRef(),
    cursorEl = useRef();
  const { result, rendered, parsing } = useDocument(
    source,
    minified ? "" : options.indent,
    sorted,
  );
  const { root, error, duplicates } = result;
  const text = rendered.text || "",
    issue = error || rendered.error;
  function locate([ln, col]) {
    if (cursorEl.current)
      cursorEl.current.textContent = "Ln " + ln + ", Col " + col;
  }
  function update(fields) {
    const next = { ...options, ...fields };
    if (fields.design) next.accent = options.accents[fields.design];
    if (fields.accent)
      next.accents = { ...options.accents, [next.design]: fields.accent };
    setOptions(next);
    try {
      localStorage.setItem(
        "bracify:dual:prefs",
        JSON.stringify({ ...next, words: undefined }),
      );
    } catch {
      // Private browsing can block storage. Keep the current tab usable.
    }
  }
  function message(s) {
    tick(false);
    clearTimeout(timer.current);
    notify(s);
    timer.current = setTimeout(() => {
      notify("");
      tick(false);
    }, 2400);
  }
  function go(i = 0) {
    expand(false);
    requestAnimationFrame(() => {
      input.current.go(i);
      if (innerWidth < 801)
        workspace.current.scrollIntoView({ block: "start" });
    });
  }
  function inspect(path, _node, span, opts = {}) {
    setSelectedPath(path);
    expand(false);
    requestAnimationFrame(() => {
      if (span) {
        input.current?.reveal(span.from, span.to, { focus: !!opts.focus });
      }
      if (opts.focus && innerWidth < 801) {
        if (view === "Tree" || view === "Graph") setReturnView(view);
        workspace.current?.scrollIntoView({ block: "start" });
      }
    });
  }
  function onViewInput(from, to) {
    if (view === "Tree" || view === "Graph") setReturnView(view);
    expand(false);
    requestAnimationFrame(() => {
      input.current?.reveal(from, to, { focus: true });
      if (innerWidth < 801) {
        workspace.current?.scrollIntoView({ block: "start" });
      }
    });
  }
  function apply(s, msg) {
    open("");
    show("Code");
    minify(false);
    sort(false);
    expand(false);
    setSelectedPath(null);
    setReturnView("");
    input.current.replace(s.replace(/\r\n?/g, "\n"));
    go();
    message(msg);
  }
  function format(compact) {
    if (parsing) return message("Still checking the input…");
    if (!root) {
      go(result.at);
      message(error || "Paste JSON or load a sample first.");
      return;
    }
    show("Code");
    minify(compact);
    if (minified === compact && rendered.error) return message(rendered.error);
    requestAnimationFrame(() => {
      const pane = outputPane.current;
      if (innerWidth < 801)
        pane.scrollIntoView({
          block: "start",
          behavior:
            options.motion &&
            !matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "smooth"
              : "instant",
        });
      if (
        options.motion &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        pane.animate(
          [
            { boxShadow: "inset 0 0 0 2px var(--a)" },
            { boxShadow: "inset 0 0 0 2px transparent" },
          ],
          { duration: 550 },
        );
    });
    if (source.length < WORKER_THRESHOLD || minified === compact)
      message(compact ? "Minified output" : "Formatted output");
  }
  async function copy(s, label = "Copied") {
    try {
      await navigator.clipboard.writeText(s);
      message(label);
      if (label === "Output copied") tick(true);
    } catch {
      manual(s);
      open("clipboard");
    }
  }
  async function paste() {
    try {
      const s = await navigator.clipboard.readText();
      if (!s) return message("Clipboard is empty.");
      if (s.length > MAX)
        return message("Clipboard is too large. Try a smaller input.");
      apply(s, "Pasted from clipboard");
    } catch {
      go();
      message("Use " + mod + " + V in the input editor to paste.");
    }
  }
  async function load(f) {
    if (!f) return;
    if (f.size > MAX) return message("Choose a file up to 1 MiB.");
    try {
      const raw = new TextDecoder("utf-8", { fatal: true }).decode(
        await f.arrayBuffer(),
      );
      apply(raw, "File loaded");
    } catch {
      message("Could not read the file. Choose UTF-8 JSON.");
    }
  }
  function needsRoot(name) {
    if (parsing) return message("Still checking the input…");
    if (!root) return message("Add valid JSON first.");
    if (duplicates) return message("Resolve duplicate keys first.");
    open(name);
  }
  function toggleSort() {
    if (parsing) return message("Still checking the input…");
    if (!root) return message("Add valid JSON first.");
    if (duplicates) return message("Resolve duplicate keys first.");
    sort(!sorted);
    show("Code");
    message(sorted ? "Original key order restored" : "Keys sorted in output");
  }
  const actions = [
    {
      id: "format",
      label: "Format JSON",
      keywords: "pretty indent",
      shortcut: mod + " + Enter",
      run: () => format(false),
    },
    {
      id: "minify",
      label: "Minify JSON",
      keywords: "compact",
      shortcut: mod + " + Shift + Enter",
      run: () => format(true),
    },
    {
      id: "sort",
      label: sorted ? "Unsort keys" : "Sort keys alphabetically",
      keywords: "sort keys order",
      run: toggleSort,
    },
    {
      id: "view-code",
      label: "Show Code view",
      keywords: "output editor",
      run: () => show("Code"),
    },
    {
      id: "view-tree",
      label: "Show Tree view",
      keywords: "explore branches",
      run: () => {
        if (!root) return message("Add valid JSON first.");
        if (duplicates) return message("Resolve duplicate keys first.");
        show("Tree");
      },
    },
    {
      id: "view-graph",
      label: "Show Graph view",
      keywords: "explore nodes svg",
      run: () => {
        if (!root) return message("Add valid JSON first.");
        if (duplicates) return message("Resolve duplicate keys first.");
        show("Graph");
      },
    },
    {
      id: "theme-night",
      label: "Switch to Night theme",
      keywords: "dark mode",
      run: () => update({ night: true }),
    },
    {
      id: "theme-day",
      label: "Switch to Day theme",
      keywords: "light mode",
      run: () => update({ night: false }),
    },
    {
      id: "transform",
      label: "Transform keys & values…",
      keywords: "rename mask case",
      run: () => needsRoot("words"),
    },
    {
      id: "compare",
      label: "Compare with another JSON…",
      keywords: "diff",
      run: () => open("compare"),
    },
    {
      id: "convert",
      label: "Convert to TypeScript, CSV or JSON Lines…",
      keywords: "export ts csv jsonl",
      run: () => needsRoot("convert"),
    },
    {
      id: "samples",
      label: "Load a sample…",
      keywords: "example",
      run: () => open("samples"),
    },
    {
      id: "copy-output",
      label: "Copy formatted output",
      keywords: "clipboard",
      run: () =>
        text ? copy(text, "Output copied") : message("No output to copy."),
    },
    {
      id: "focus",
      label: focus ? "Exit focus mode" : "Enter focus mode",
      keywords: "fullscreen expand",
      shortcut: "Alt + F",
      run: () => full(!focus),
    },
    {
      id: "settings",
      label: "Open Settings…",
      keywords: "preferences accent font wrap motion",
      run: () => open("settings"),
    },
  ];
  useEffect(() => {
    const key = (e) => {
      if (!inStudio || e.isComposing) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        e.stopPropagation();
        if (panel && panel !== "palette") return;
        open(panel === "palette" ? "" : "palette");
        return;
      }
      if (panel) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        format(e.shiftKey);
      }
      if (e.altKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        full(!focus);
      }
      if (e.key === "Escape" && !document.querySelector(".cm-panel")) {
        if (wide) expand(false);
        else full(false);
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  });
  useEffect(() => {
    if (duplicates) {
      show("Code");
      sort(false);
    }
  }, [duplicates]);
  const airship = options.design === "Airship";
  const valid = !!root;
  const badge = parsing
    ? "Checking…"
    : valid
      ? duplicates
        ? "Duplicate keys"
        : "Valid JSON"
      : result.limit
        ? "Over limit"
        : error
          ? "Invalid JSON"
          : "Empty";
  const status = valid
    ? duplicates
      ? "warn"
      : "good"
    : error
      ? "bad"
      : "neutral";
  return (
    <>
      <div hidden={inStudio}>
        <Landing transfer={transfer} motion={options.motion} />
      </div>
      {visited && (
        <div hidden={!inStudio}>
          <div
            data-design={options.design}
            data-theme={options.night ? "night" : "day"}
            data-accent={options.accent}
            style={{ "--code-size": options.font + "px" }}
            className={
              "app" +
              (focus ? " focus" : "") +
              (wide ? " wide" : "") +
              (options.motion ? "" : " still")
            }
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes("Files")) {
                e.preventDefault();
                setDrag(true);
              }
            }}
            onDragLeave={(e) => {
              if (!e.relatedTarget) setDrag(false);
            }}
            onDropCapture={(e) => {
              if (e.dataTransfer.files.length) {
                e.preventDefault();
                e.stopPropagation();
                setDrag(false);
                if (!panel) load(e.dataTransfer.files[0]);
              }
            }}
          >
            <header>
              <div className="wrap header-in">
                <Brand airship={airship} />
                <nav aria-label="JSON tools">
                  <Tool
                    label="Formatter"
                    icon={Braces}
                    aria-current="page"
                    onClick={() => {
                      expand(false);
                      show("Code");
                      go();
                    }}
                  >
                    Formatter
                  </Tool>
                  <Tool
                    label="Compare"
                    icon={GitCompareArrows}
                    onClick={() => open("compare")}
                  >
                    Compare
                  </Tool>
                  <Tool
                    label="Convert"
                    icon={ArrowRightLeft}
                    onClick={() => needsRoot("convert")}
                  >
                    Convert
                  </Tool>
                </nav>
                <div className="header-actions">
                  <Tool
                    label="Keyboard shortcuts"
                    icon={Keyboard}
                    onClick={() => open("shortcuts")}
                  >
                    <span className="optional">Shortcuts</span>
                  </Tool>
                  <hr />
                  <Tool
                    label={options.night ? "Use day theme" : "Use night theme"}
                    icon={options.night ? Sun : Moon}
                    onClick={() => update({ night: !options.night })}
                  />
                  <Tool
                    label="Customize"
                    icon={Settings}
                    onClick={() => open("settings")}
                  />
                </div>
              </div>
            </header>
            <main>
              {airship ? (
                <>
                  <Sky />
                  <div className="wrap intro">
                    <h1 tabIndex={-1}>
                      JSON <span>Formatter</span>
                    </h1>
                    <p>Format, validate, and visualize JSON in real time.</p>
                  </div>
                </>
              ) : (
                <div className="wrap studio-title">
                  <h1 tabIndex={-1}>
                    JSON <em>Formatter</em>
                  </h1>
                  <a href="#home">
                    <ArrowLeft size={16} />
                    Home
                  </a>
                </div>
              )}
              <div className="wrap work" ref={workspace}>
                <div className="toolbar">
                  <div className="group">
                    <Tool
                      icon={WandSparkles}
                      className={"primary" + (minified ? " compact" : "")}
                      label="Format JSON"
                      onClick={() => format(false)}
                    >
                      Format <kbd aria-hidden="true" data-key={mod + " ↵"} />
                    </Tool>
                    <Tool
                      icon={Minimize2}
                      label="Minify"
                      aria-pressed={minified}
                      onClick={() => format(true)}
                    >
                      Minify
                    </Tool>
                    <Tool
                      icon={ArrowDownAZ}
                      label="Sort keys"
                      aria-pressed={sorted}
                      disabled={!!duplicates}
                      onClick={toggleSort}
                    >
                      Sort keys
                    </Tool>
                    <hr />
                    <label className="indent">
                      <IndentIncrease size={17} />
                      <select
                        aria-label="Indentation"
                        value={options.indent}
                        onChange={(e) => {
                          update({ indent: e.target.value });
                          minify(false);
                        }}
                      >
                        <option value="  ">2 spaces</option>
                        <option value="    ">4 spaces</option>
                        <option value={"\t"}>Tabs</option>
                      </select>
                      <ChevronDown size={14} />
                    </label>
                    <Tool
                      icon={Replace}
                      label="Transform"
                      onClick={() => needsRoot("words")}
                    >
                      Transform
                    </Tool>
                  </div>
                  <div className="group right">
                    <Tool
                      icon={FlaskConical}
                      label="Samples"
                      onClick={() => open("samples")}
                    >
                      Samples
                      <ChevronDown size={14} />
                    </Tool>
                    <Tool
                      icon={FileUp}
                      className="bordered"
                      label="Upload JSON"
                      onClick={() => file.current.click()}
                    >
                      Upload
                    </Tool>
                    <input
                      type="file"
                      ref={file}
                      accept=".json,.txt,application/json,text/plain"
                      hidden
                      onChange={(e) => {
                        load(e.target.files[0]);
                        e.target.value = "";
                      }}
                    />
                    <hr />
                    <Tool
                      icon={focus ? Shrink : Expand}
                      label={focus ? "Exit focus mode" : "Focus mode"}
                      onClick={() => full(!focus)}
                    />
                  </div>
                </div>
                <div className="panes">
                  <section className="pane input">
                    <div className="pane-head">
                      <h2>Input</h2>
                      <span className={"badge " + status} aria-live="polite">
                        {valid && !duplicates ? (
                          <CheckCircle2 size={13} />
                        ) : (
                          !parsing && !result.empty && <AlertCircle size={13} />
                        )}
                        {badge}
                      </span>
                      <div className="pane-actions">
                        <Tool icon={Clipboard} label="Paste" onClick={paste}>
                          <span>Paste</span>
                        </Tool>
                        <Tool
                          icon={Search}
                          label="Search input"
                          onClick={() => input.current.find()}
                        />
                        <Tool
                          icon={Trash2}
                          label="Clear input"
                          onClick={() => apply("", "Cleared · Undo available")}
                        />
                      </div>
                    </div>
                    <div className="pane-body">
                      <Editor
                        api={input}
                        value={source}
                        onEdit={(s) => {
                          setReturnView("");
                          setSelectedPath(null);
                          edit(s);
                        }}
                        onPaste={(event, selection) => {
                          const s = event.clipboardData?.getData("text/plain");
                          if (!s) return false;
                          const replaceSample =
                            source === first && selection.empty;
                          const remaining = replaceSample
                            ? 0
                            : source.length - (selection.to - selection.from);
                          if (s.length + remaining > MAX) {
                            event.preventDefault();
                            message(
                              "Clipboard is too large. Try a smaller input.",
                            );
                            return true;
                          }
                          // Never append a first paste to the default example.
                          if (!replaceSample) return false;
                          event.preventDefault();
                          apply(s, "Pasted from clipboard");
                          return true;
                        }}
                        onPosition={locate}
                        options={options}
                        issue={result.line}
                      />
                    </div>
                    <div className="status">
                      <Stats text={source} />
                      {returnView && returnView === view && root && (
                        <button
                          type="button"
                          className="return-explore"
                          onClick={() => {
                            show(returnView);
                            setReturnView("");
                            requestAnimationFrame(() =>
                              outputPane.current?.scrollIntoView({
                                block: "start",
                              }),
                            );
                          }}
                        >
                          Back to {returnView}
                        </button>
                      )}
                      <span ref={cursorEl}>Ln 1, Col 1</span>
                    </div>
                  </section>
                  <section className="pane output" ref={outputPane}>
                    <div className="pane-head">
                      <h2>Output</h2>
                      <div className="choices views">
                        {[
                          ["Code", Code2],
                          ["Tree", ListTree],
                          ["Graph", Network],
                        ].map(([name, Icon]) => (
                          <Tool
                            icon={Icon}
                            label={name}
                            key={name}
                            disabled={name !== "Code" && !!duplicates}
                            aria-pressed={name === view}
                            onClick={() => show(name)}
                          >
                            <span>{name}</span>
                          </Tool>
                        ))}
                      </div>
                      <div className="pane-actions">
                        <Tool
                          icon={copied ? Check : Copy}
                          label="Copy output"
                          onClick={() => copy(text, "Output copied")}
                          disabled={!text}
                        >
                          <span>{copied ? "Copied" : "Copy"}</span>
                        </Tool>
                        <Tool
                          icon={Download}
                          label="Download JSON"
                          onClick={() =>
                            saveFile(
                              text,
                              "bracify" + (minified ? ".min" : "") + ".json",
                              "application/json",
                            )
                          }
                          disabled={!text}
                        />
                        <Tool
                          icon={wide ? Shrink : Maximize2}
                          label={wide ? "Show input" : "Expand output"}
                          onClick={() => expand(!wide)}
                        />
                      </div>
                    </div>
                    <div className="pane-body">
                      {parsing ? (
                        <div className="empty" role="status">
                          Checking JSON…
                        </div>
                      ) : issue || !root ? (
                        <div className="empty">
                          {issue ? (
                            <AlertCircle size={26} />
                          ) : (
                            <FileJson2 size={29} />
                          )}
                          <strong>
                            {error && !result.limit
                              ? "Check line " +
                                result.line +
                                ", column " +
                                result.column
                              : issue
                                ? "Processing limit"
                                : "Ready for JSON"}
                          </strong>
                          <p>
                            {issue ||
                              "Paste JSON in the input or choose a sample."}
                          </p>
                          {error && !result.limit ? (
                            <button onClick={() => go(result.at)}>
                              Jump to error
                            </button>
                          ) : rendered.error ? (
                            <button onClick={() => format(true)}>Minify</button>
                          ) : (
                            !issue && (
                              <button onClick={() => open("samples")}>
                                Load sample
                              </button>
                            )
                          )}
                        </div>
                      ) : view === "Code" || duplicates ? (
                        <Editor
                          api={output}
                          value={text}
                          readOnly
                          options={{
                            ...options,
                            wrap: options.wrap || minified,
                          }}
                        />
                      ) : view === "Tree" ? (
                        <Tree
                          root={root}
                          copy={copy}
                          inspect={inspect}
                          selectedPath={selectedPath}
                          clearSelection={() => setSelectedPath(null)}
                          onViewInput={onViewInput}
                        />
                      ) : (
                        <Graph
                          root={root}
                          copy={copy}
                          inspect={inspect}
                          selectedPath={selectedPath}
                          clearSelection={() => setSelectedPath(null)}
                          onViewInput={onViewInput}
                        />
                      )}
                    </div>
                    {!!duplicates && (
                      <div className="duplicate">
                        Repeated keys preserved. Resolve duplicates for
                        structured views and conversion.
                      </div>
                    )}
                    <div className="status">
                      <Stats text={text} />
                      {parsing ? (
                        <span className="live">
                          <i />
                          Parsing…
                        </span>
                      ) : (
                        root && (
                          <span className="live">
                            <i />
                            {minified
                              ? "Minified"
                              : sorted
                                ? "Sorted"
                                : "Live output"}
                          </span>
                        )
                      )}
                    </div>
                  </section>
                </div>
              </div>
            </main>
            <footer className="wrap">
              <span>
                <ShieldCheck size={16} />
                Processed locally in your browser
              </span>
              <span>
                Built with ♥ by <strong>RHLIVERSE</strong>
              </span>
            </footer>
            {panel && (
              <Dialog
                key={panel}
                {...{
                  options,
                  update,
                  root,
                  duplicates,
                  source,
                  apply,
                  copy,
                  fallback,
                  actions,
                  inspect,
                  message,
                }}
                openDialog={open}
                name={panel}
                close={() => open("")}
              />
            )}
            {toast && (
              <div className="toast" role="status" aria-live="polite">
                {toast.includes("Undo available") ? (
                  <button
                    onClick={() => {
                      undo(input.current.view);
                      go();
                      notify("");
                    }}
                  >
                    <Undo2 size={15} />
                    {toast.split(" ·")[0]} · Undo
                  </button>
                ) : (
                  toast
                )}
              </div>
            )}
            {drag && !panel && (
              <div className="drop">
                <FileUp />
                Drop a JSON file
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
