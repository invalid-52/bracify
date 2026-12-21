import { useEffect, useRef, useState, useMemo } from "react";
import {
  X,
  Check,
  Copy,
  Download,
  Replace,
  ArrowRight,
  Info,
  FileJson2,
} from "lucide-react";
import {
  print,
  parse,
  transform,
  compare,
  convert,
  resolvePointer,
  MAX,
  samples,
} from "./json";
import { COMMAND_HELP, parseCommand, fuzzyScore } from "./commands";

const titles = {
  palette: "Command palette",
  settings: "Customize Bracify",
  words: "Transform JSON",
  shortcuts: "Keyboard shortcuts",
  compare: "Compare JSON",
  convert: "Convert JSON",
  samples: "Choose a sample",
  clipboard: "Copy manually",
};
export const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";
export function saveFile(text, name, type = "text/plain") {
  const url = URL.createObjectURL(
    new Blob([text], { type: type + ";charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function Toggle({ on, label, set }) {
  return (
    <button className="toggle" aria-pressed={on} onClick={() => set(!on)}>
      <span>{label}</span>
      <i />
    </button>
  );
}
export function Dialog({
  name,
  close,
  options,
  update,
  source,
  root,
  duplicates,
  apply,
  copy,
  fallback,
  actions,
  openDialog,
  inspect,
  message,
}) {
  const ref = useRef();
  useEffect(() => {
    const prev = document.activeElement;
    const el = ref.current;
    el.showModal();
    el.querySelector("[data-initial-focus]")?.focus();
    return () => {
      el.close();
      if (prev && typeof prev.focus === "function" && prev.isConnected) {
        prev.focus();
      }
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={titles[name]}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section className={"dialog " + name}>
        <div className="dialog-title">
          <h2>{titles[name]}</h2>
          <button className="icon" title="Close" onClick={close}>
            <X />
          </button>
        </div>
        <div className="dialog-body">
          {name === "palette" && (
            <CommandPalette
              {...{
                options,
                update,
                root,
                duplicates,
                apply,
                actions,
                inspect,
                message,
                close,
              }}
            />
          )}
          {name === "settings" && <Settings {...{ options, update }} />}
          {name === "words" && <Transform {...{ root, apply, options }} />}
          {name === "shortcuts" && (
            <>
              <div className="shortcuts-list">
                {[
                  ["Command palette", mod + " + K"],
                  ["Format JSON", mod + " + Enter"],
                  ["Minify", mod + " + Shift + Enter"],
                  ["Search focused editor", mod + " + F"],
                  ["Undo input edit", mod + " + Z"],
                  ["Redo input edit", mod + " + Shift + Z"],
                  ["Indent selection", "Tab"],
                  ["Outdent selection", "Shift + Tab"],
                  ["Leave the editor", "Esc, then Tab"],
                  ["Focus mode", "Alt + F"],
                  ["Close dialog or exit focus mode", "Esc"],
                ].map(([a, b]) => (
                  <div key={a}>
                    {a}
                    <kbd>{b}</kbd>
                  </div>
                ))}
              </div>
              <div className="dialog-actions">
                <button
                  type="button"
                  className="primary"
                  onClick={() => openDialog("palette")}
                >
                  Open command palette
                </button>
              </div>
            </>
          )}
          {name === "compare" && <Compare source={source} />}
          {name === "convert" && <Convert {...{ root, copy }} />}
          {name === "samples" && (
            <div className="sample-list">
              {Object.entries(samples).map(([s, data]) => (
                <button key={s} onClick={() => apply(data, "Sample loaded")}>
                  <FileJson2 />
                  {s}
                  <ArrowRight />
                </button>
              ))}
              <p>
                Loading a sample replaces the input. Undo in the editor to
                restore it.
              </p>
            </div>
          )}
          {name === "clipboard" && (
            <>
              <p>
                Clipboard access is unavailable. Select the text and press {mod}{" "}
                + C.
              </p>
              <textarea
                readOnly
                data-initial-focus
                defaultValue={fallback}
                onFocus={(e) => e.target.select()}
                aria-label="Copy text"
              />
            </>
          )}
        </div>
      </section>
    </dialog>
  );
}
function Settings({ options, update }) {
  return (
    <>
      <div className="design-picker" role="group" aria-label="Formatter theme">
        <strong>Formatter theme</strong>
        {["Airship", "Editorial"].map((design) => (
          <button
            key={design}
            className="theme-option"
            aria-pressed={design === options.design}
            onClick={() => update({ design })}
          >
            <span
              className={"thumbnail " + design.toLowerCase()}
              aria-hidden="true"
            />
            <span>
              {design}
              {design === options.design && <Check size={16} />}
            </span>
          </button>
        ))}
      </div>
      <div className="form-row">
        Accent
        <div className="swatches">
          {["Vermilion", "Ocean", "Rose", "Forest", "Violet"].map((accent) => (
            <button
              key={accent}
              data-accent={accent}
              title={accent}
              aria-pressed={accent === options.accent}
              onClick={() => update({ accent })}
            >
              {accent === options.accent && <Check size={17} />}
            </button>
          ))}
        </div>
      </div>
      <label className="form-row">
        Code size
        <select
          value={options.font}
          onChange={(e) => update({ font: Number(e.target.value) })}
        >
          {[12, 13, 14, 15, 16, 18, 20].map((f) => (
            <option key={f} value={f}>
              {f} px
            </option>
          ))}
        </select>
      </label>
      <label className="stack">
        Highlight words
        <input
          maxLength={180}
          value={options.words}
          placeholder="project, active, author"
          onChange={(e) => update({ words: e.target.value })}
        />
      </label>
      <p>
        Enter up to 12 comma-separated terms. Highlights stay in this tab and
        leave your data unchanged.
      </p>
      {Object.entries({
        night: "Night theme",
        wrap: "Wrap long lines",
        motion: "Animations",
      }).map(([key, label]) => (
        <Toggle
          key={key}
          label={label}
          on={options[key]}
          set={(v) => update({ [key]: v })}
        />
      ))}
    </>
  );
}
function Transform({ root, options, apply }) {
  const [action, setAction] = useState("keys"),
    [find, setFind] = useState(""),
    [replace, setReplace] = useState("");
  const result = useMemo(() => {
    try {
      const { changes, node } = transform(root, { action, find, replace });
      const out = print(node, options.indent);
      return out.length > MAX
        ? { error: "Result exceeds the input limit." }
        : { out, changes };
    } catch (e) {
      return { error: e.message };
    }
  }, [action, find, replace, root, options.indent]);
  return (
    <>
      <label className="stack">
        Action
        <select
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setFind("");
            setReplace("");
          }}
        >
          <option value="keys">Replace text in keys</option>
          <option value="strings">Replace text in string values</option>
          <option value="mask">Mask fields by key</option>
          {["camelCase", "snake_case", "kebab-case"].map((x, i) => (
            <option key={x} value={["camel", "snake", "kebab"][i]}>
              Rename keys to {x}
            </option>
          ))}
        </select>
      </label>
      {action === "mask" ? (
        <>
          <label className="stack">
            Keys to mask
            <input
              maxLength={300}
              placeholder="email, password, token"
              value={find}
              onChange={(e) => setFind(e.target.value)}
            />
          </label>
          <p>
            Exact key names, ignoring case. Each matching value becomes
            “[hidden]”. Check the preview before sharing.
          </p>
        </>
      ) : (
        ["keys", "strings"].includes(action) && (
          <div className="duo">
            <label className="stack">
              Find
              <input
                value={find}
                maxLength={300}
                onChange={(e) => setFind(e.target.value)}
                placeholder="Case sensitive"
              />
            </label>
            <label className="stack">
              Replace with
              <input
                maxLength={300}
                value={replace}
                onChange={(e) => setReplace(e.target.value)}
                placeholder="Leave blank to remove"
              />
            </label>
          </div>
        )
      )}
      {result.error ? (
        <p className="err">{result.error}</p>
      ) : (
        <>
          <p>
            Preview · {result.changes}{" "}
            {result.changes === 1 ? "change" : "changes"} to the input
          </p>
          <pre className="preview">{result.out}</pre>
        </>
      )}
      <div className="dialog-actions">
        <button
          className="primary"
          disabled={!result.changes}
          onClick={() => apply(result.out, "Changes applied · Undo available")}
        >
          <Replace />
          Apply changes
        </button>
      </div>
    </>
  );
}
function Compare({ source }) {
  const [other, setOther] = useState("");
  const a = useMemo(() => parse(source), [source]);
  const result = useMemo(() => {
    if (other.length > MAX)
      return {
        error: "Second document exceeds the 1,048,576 character limit.",
      };
    const b = parse(other);
    for (const [label, item] of [
      ["Input", a],
      ["Second document", b],
    ]) {
      if (!item.root)
        return {
          error: item.empty
            ? "Add JSON to the " + label.toLowerCase() + "."
            : label + " · Line " + item.line + " · " + item.error,
        };
      if (item.duplicates)
        return {
          error:
            "Resolve duplicate keys in the " + label.toLowerCase() + " first.",
        };
    }
    return compare(a.root, b.root);
  }, [a, other]);
  return (
    <>
      <p>
        Compare keys and values with the current input. Array order and number
        spelling matter. Object key order is ignored.
      </p>
      <div className="duo">
        <label className="stack">
          Input
          <textarea readOnly value={source} />
        </label>
        <label className="stack">
          Second document
          <textarea
            data-initial-focus
            spellCheck="false"
            placeholder="Paste JSON to compare…"
            value={other}
            onChange={(e) => setOther(e.target.value)}
          />
        </label>
      </div>
      {result.error ? (
        <p>{result.error}</p>
      ) : (
        <>
          <b>
            {result.total
              ? result.total +
                (result.total === 1 ? " difference" : " differences") +
                (result.total > 250 ? " · first 250 shown" : "")
              : "Identical documents"}
          </b>
          <div className="differences">
            {result.rows.map((r, i) => (
              <div key={i + r.path}>
                <small className={r.kind}>{r.kind}</small>
                <code>{r.path || "$"}</code>
                <span>
                  {r.before && <del>{r.before}</del>}{" "}
                  {r.after && <ins>{r.after}</ins>}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
function Convert({ root, copy }) {
  const [type, select] = useState("TypeScript"),
    [copied, mark] = useState("");
  const ext = { TypeScript: "ts", CSV: "csv", "JSON Lines": "jsonl" }[type];
  let result, error;
  try {
    result = convert(root, type);
  } catch (e) {
    error = e.message;
  }
  return (
    <>
      <div className="choices">
        {["TypeScript", "CSV", "JSON Lines"].map((f) => (
          <button key={f} aria-pressed={f === type} onClick={() => select(f)}>
            {f}
          </button>
        ))}
      </div>
      {error ? (
        <p className="info">
          <Info />
          {error}
        </p>
      ) : (
        <>
          <p>
            {
              {
                ts: "A type inferred from the values in this sample.",
                csv: "Nested data stays JSON. Potential spreadsheet formulas receive a leading apostrophe.",
                jsonl: "One compact JSON value per line.",
              }[ext]
            }
          </p>
          <pre className="preview">{result || "Empty array"}</pre>
          <div className="dialog-actions">
            <button
              disabled={!result}
              onClick={async () => {
                await copy(result);
                mark(type);
              }}
            >
              <Copy />
              {copied === type ? "Copied" : "Copy"}
            </button>
            <button
              className="primary"
              disabled={!result}
              onClick={() => saveFile(result, "bracify." + ext)}
            >
              <Download />
              Download
            </button>
          </div>
        </>
      )}
    </>
  );
}
function CommandPalette({
  options,
  update,
  root,
  duplicates,
  apply,
  actions,
  inspect,
  message,
  close,
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [preview, setPreview] = useState(null);
  const inputRef = useRef();
  const listRef = useRef();
  const parsed = useMemo(() => parseCommand(query), [query]);

  const rankedActions = useMemo(() => {
    const q = parsed.kind === "search" ? parsed.query : "";
    if (parsed.kind !== "empty" && parsed.kind !== "search") return [];
    return actions
      .map((a) => ({
        ...a,
        score: q ? fuzzyScore(q, a.label + " " + (a.keywords || "")) : 1,
      }))
      .filter((a) => a.score > 0)
      .sort((a, b) => b.score - a.score);
  }, [parsed, actions]);

  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, query]);

  const transformPreview = useMemo(() => {
    if (parsed.kind !== "mask" && parsed.kind !== "rename") return null;
    if (!root) return { error: "Add valid JSON first." };
    if (duplicates) return { error: "Resolve duplicate keys first." };
    try {
      const res =
        parsed.kind === "mask"
          ? transform(root, { action: "mask", find: parsed.keys })
          : transform(root, {
              action: "rename",
              find: parsed.from,
              replace: parsed.to,
            });
      const out = print(res.node, options.indent);
      if (out.length > MAX) return { error: "Result exceeds the input limit." };
      return {
        title:
          parsed.kind === "mask"
            ? "Mask keys: " + parsed.keys
            : 'Rename "' + parsed.from + '" to "' + parsed.to + '"',
        changes: res.changes,
        paths: res.paths,
        out,
      };
    } catch (e) {
      return { error: e.message };
    }
  }, [parsed, root, duplicates, options.indent]);

  const pointerMatch = useMemo(() => {
    if (parsed.kind !== "go") return null;
    if (!root) return { error: "Add valid JSON first." };
    if (duplicates) return { error: "Resolve duplicate keys first." };
    const hit = resolvePointer(root, parsed.pointer);
    if (!hit) return { error: "Pointer not found: " + parsed.pointer };
    return hit;
  }, [parsed, root, duplicates]);

  function runCommand() {
    if (parsed.kind === "highlight") {
      update({ words: parsed.words });
      close();
      message(
        parsed.words ? "Highlighting: " + parsed.words : "Highlights cleared",
      );
      return;
    }
    if (parsed.kind === "mask" || parsed.kind === "rename") {
      if (transformPreview?.error) return;
      setPreview(transformPreview);
      return;
    }
    if (parsed.kind === "go") {
      if (pointerMatch?.error) return;
      close();
      inspect(
        pointerMatch.path,
        pointerMatch.node,
        { from: pointerMatch.start, to: pointerMatch.end },
        { focus: true },
      );
      message("Jumped to " + (parsed.pointer || "$"));
      return;
    }
    if (parsed.kind === "action") {
      const act = actions.find((a) => a.id === parsed.id);
      if (act) {
        close();
        act.run();
      }
      return;
    }
    if (rankedActions[active]) {
      close();
      rankedActions[active].run();
    }
  }

  if (preview) {
    return (
      <div className="palette-preview">
        <p className="palette-summary">
          <strong>{preview.title}</strong> · {preview.changes}{" "}
          {preview.changes === 1 ? "field" : "fields"} affected
        </p>
        {!!preview.paths.length && (
          <div className="palette-paths">
            {preview.paths.slice(0, 12).map((p, i) => (
              <code key={i}>{p}</code>
            ))}
            {preview.changes > 12 && (
              <small>+{preview.changes - 12} more</small>
            )}
          </div>
        )}
        <pre className="preview">{preview.out}</pre>
        <div className="dialog-actions">
          <button
            type="button"
            autoFocus
            onClick={() => {
              setPreview(null);
              requestAnimationFrame(() => inputRef.current?.focus());
            }}
          >
            Back
          </button>
          <button
            type="button"
            className="primary"
            disabled={!preview.changes}
            onClick={() =>
              apply(preview.out, "Changes applied · Undo available")
            }
          >
            <Replace />
            Apply changes
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="palette-box"
      onKeyDown={(e) => {
        if (e.target !== inputRef.current || e.nativeEvent.isComposing) return;
        if (e.key === "ArrowDown" && rankedActions.length) {
          e.preventDefault();
          setActive((active + 1) % rankedActions.length);
        } else if (e.key === "ArrowUp" && rankedActions.length) {
          e.preventDefault();
          setActive((active - 1 + rankedActions.length) % rankedActions.length);
        } else if (e.key === "Enter") {
          e.preventDefault();
          runCommand();
        }
      }}
    >
      <input
        ref={inputRef}
        data-initial-focus
        className="palette-input"
        aria-label="Command or search"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={!!rankedActions.length}
        aria-controls={rankedActions.length ? "palette-list" : undefined}
        aria-activedescendant={
          rankedActions[active]?.id && "action-" + rankedActions[active].id
        }
        spellCheck="false"
        autoComplete="off"
        placeholder="Type a command or search actions… (e.g. mask email, token)"
        value={query}
        onChange={(e) => {
          setActive(0);
          setQuery(e.target.value);
        }}
      />
      {(parsed.hint || transformPreview?.error || pointerMatch?.error) && (
        <p className="err" role="status">
          {parsed.hint || transformPreview?.error || pointerMatch?.error}
        </p>
      )}
      {parsed.kind === "highlight" && (
        <button type="button" className="palette-hit" onClick={runCommand}>
          <span>
            {parsed.words
              ? 'Highlight "' + parsed.words + '" in both code panes'
              : "Clear custom word highlights"}
          </span>
          <kbd>Enter</kbd>
        </button>
      )}
      {(parsed.kind === "mask" || parsed.kind === "rename") &&
        transformPreview &&
        !transformPreview.error && (
          <button type="button" className="palette-hit" onClick={runCommand}>
            <span>
              Preview {transformPreview.title} ({transformPreview.changes}{" "}
              {transformPreview.changes === 1 ? "change" : "changes"})
            </span>
            <kbd>Enter</kbd>
          </button>
        )}
      {parsed.kind === "go" && pointerMatch && !pointerMatch.error && (
        <button type="button" className="palette-hit" onClick={runCommand}>
          <span>Jump to {parsed.pointer}</span>
          <kbd>Enter</kbd>
        </button>
      )}
      {parsed.kind === "action" && (
        <button type="button" className="palette-hit" onClick={runCommand}>
          <span>
            Run {actions.find((a) => a.id === parsed.id)?.label || parsed.id}
          </span>
          <kbd>Enter</kbd>
        </button>
      )}
      {(parsed.kind === "empty" || parsed.kind === "search") && (
        <div
          className="palette-list"
          ref={listRef}
          id="palette-list"
          role={rankedActions.length ? "listbox" : "status"}
          aria-label={rankedActions.length ? "Available actions" : undefined}
        >
          {rankedActions.length ? (
            rankedActions.map((a, i) => (
              <button
                key={a.id}
                type="button"
                role="option"
                tabIndex={-1}
                id={"action-" + a.id}
                aria-selected={i === active}
                className={"palette-item" + (i === active ? " active" : "")}
                onMouseEnter={() => setActive(i)}
                onClick={() => {
                  close();
                  a.run();
                }}
              >
                <span>{a.label}</span>
                {a.shortcut && <kbd>{a.shortcut}</kbd>}
              </button>
            ))
          ) : (
            <p className="palette-empty">
              No matching action. Try one of the supported commands below.
            </p>
          )}
        </div>
      )}
      <div className="palette-help">
        <strong>Local commands</strong>
        {COMMAND_HELP.map((h) => (
          <div key={h.cmd}>
            <code>{h.cmd}</code>
            <span>{h.desc}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
