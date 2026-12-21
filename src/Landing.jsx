import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowUp,
  ArrowDown,
  Plus,
  RotateCcw,
  ShieldCheck,
  Check,
  Clipboard,
  Menu,
  X,
  Braces,
  Workflow,
  FileCheck2,
} from "lucide-react";
import { parse, print } from "./json";

export function Brand({ airship = false }) {
  return (
    <a
      className="wordmark"
      href="#home"
      aria-label="Bracify home"
      title="Bracify home"
    >
      <img
        alt=""
        width="40"
        height="36"
        src={airship ? "./art/airship.svg" : "./art/bracify.svg"}
      />
      Bracify
    </a>
  );
}
const features = [
  [
    Braces,
    "Format & minify",
    "Clean up JSON or compress it into a single line.",
  ],
  [
    FileCheck2,
    "Validate instantly",
    "Find the exact line and column of a syntax error.",
  ],
  [
    Workflow,
    "Explore visually",
    "Follow nested data in a tree or an interactive graph.",
  ],
  [
    ShieldCheck,
    "Private by design",
    "Work locally, with no accounts or data uploads.",
  ],
];
const questions = [
  [
    "Does my JSON leave my browser?",
    "Bracify processes the text and files you open locally in this tab. Only appearance and indentation settings are remembered. Copy or download your work before reloading the page.",
  ],
  [
    "Can I work with nested JSON?",
    "Yes. Choose Tree to search for keys and values, or Graph to follow connections. Select a value to jump to its position in the input. You can also copy a JSON Pointer from either view.",
  ],
  [
    "What can I convert JSON into?",
    "Open Convert in the formatter to infer a TypeScript type. Arrays can become JSON Lines, and arrays of objects can become CSV. Try the Flight log sample for all three formats.",
  ],
  [
    "Is there a file size limit?",
    "The formatter accepts UTF-8 files up to 1 MiB and pasted text up to 1,048,576 UTF-16 code units. It supports nesting through level 128 and up to 40,000 values. The small playground below the introduction is limited to 8,000 characters.",
  ],
  [
    "Will formatting change my data?",
    "Format and Minify change whitespace around values. They retain long numbers, escape sequences, duplicate keys and the original key order unless you select Sort keys. Transform shows a preview before you apply edits.",
  ],
];
const demo =
  '{"name":"Bracify","version":"1.0.0","private":true,"tools":["format","validate","explore"]}';
const playgroundExamples = {
  Default: demo,
  "API response":
    '{"status":200,"user":{"id":9007199254740993,"name":"Luna","roles":["admin","editor"]},"meta":{"cached":false}}',
  "Flight records":
    '[{"flight":"A01","city":"Kyoto","altitude":1820},{"flight":"B02","city":"Lisbon","altitude":2410}]',
  "Broken JSON": '{"city":"Tokyo","weather":"sunny","clouds":[1,2,3,]}',
};
const nav = [
  ["features", "Features"],
  ["playground", "Playground"],
  ["faq", "FAQ"],
];

function Playground({ transfer }) {
  const [src, edit] = useState(demo),
    [mode, choose] = useState("Format");
  const [status, setStatus] = useState("");
  const [tooLong, warn] = useState(false);
  const [example, setExample] = useState("Default");
  const [savedDraft, setSavedDraft] = useState(null);
  function pickExample(name) {
    const next = playgroundExamples[name];
    if (!next) return;
    const isPreset = Object.values(playgroundExamples).includes(src);
    if (!isPreset && src.trim()) {
      setSavedDraft(src);
    }
    setExample(name);
    edit(next);
    setStatus("");
    warn(false);
  }
  function restoreDraft() {
    if (savedDraft === null) return;
    edit(savedDraft);
    setSavedDraft(null);
    setExample("");
    setStatus("");
    warn(false);
  }
  function checkLength(e) {
    const field = e.currentTarget;
    if (
      field.value.length -
        field.selectionEnd +
        field.selectionStart +
        e.clipboardData.getData("text/plain").length >
      8000
    ) {
      e.preventDefault();
      warn(true);
    }
  }
  const result = useMemo(() => {
    const parsed = parse(src);
    if (parsed.empty) return { hint: "Paste JSON to see the output." };
    if (parsed.error)
      return {
        hint:
          "Line " +
          parsed.line +
          ", column " +
          parsed.column +
          " · " +
          parsed.error,
      };
    try {
      return {
        text: print(
          parsed.root,
          mode === "Minify" ? "" : "  ",
          mode === "Sort keys",
        ),
        duplicates: parsed.duplicates,
      };
    } catch (e) {
      return { hint: e.message };
    }
  }, [src, mode]);
  useEffect(() => {
    if (status) {
      const t = setTimeout(() => setStatus(""), 2300);
      return () => clearTimeout(t);
    }
  }, [status]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(result.text);
      setStatus("Copied");
    } catch {
      const r = document.createRange();
      r.selectNodeContents(document.querySelector(".demo-result pre"));
      const s = window.getSelection();
      s.removeAllRanges();
      s.addRange(r);
      setStatus("Use Ctrl/Cmd + C");
    }
  }
  return (
    <section id="playground" tabIndex={-1} className="play page-width">
      <div className="play-title">
        <div>
          <div className="micro">
            <i />
            Playground
          </div>
          <h2>
            Try it <em>yourself.</em>
          </h2>
        </div>
        <button
          className="text-link"
          disabled={!src.trim()}
          onClick={() => transfer(src, mode)}
        >
          Open in formatter <ArrowUpRight size={18} />
        </button>
      </div>
      <div className="demo-box">
        <div className="demo-top">
          <div>
            {["Format", "Minify", "Sort keys"].map((name) => (
              <button
                key={name}
                aria-pressed={name === mode}
                onClick={() => {
                  choose(name);
                  setStatus("");
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="demo-examples">
            <select
              aria-label="Load playground example"
              value={example}
              onChange={(e) => pickExample(e.target.value)}
            >
              {!example && (
                <option value="" disabled>
                  Custom draft
                </option>
              )}
              {Object.keys(playgroundExamples).map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            {savedDraft !== null && src !== savedDraft && (
              <button
                type="button"
                className="reset"
                onClick={restoreDraft}
                title="Return to your custom draft"
              >
                Return to draft
              </button>
            )}
            <button
              className="reset"
              title="Reset example"
              aria-label="Reset example"
              onClick={() => {
                setExample("Default");
                setSavedDraft(null);
                edit(demo);
                choose("Format");
                setStatus("");
                warn(false);
              }}
            >
              <RotateCcw size={15} />
              <span>Reset</span>
            </button>
          </div>
        </div>
        <div className="demo-split">
          <div className="demo-entry">
            <div>
              <label htmlFor="example">Input</label>
              <small>{src.length.toLocaleString()} / 8,000</small>
            </div>
            <textarea
              id="example"
              onPaste={checkLength}
              maxLength={8000}
              spellCheck="false"
              autoCapitalize="off"
              value={src}
              onChange={(e) => {
                edit(e.target.value);
                setExample("");
                setStatus("");
                warn(false);
              }}
              placeholder="Paste your JSON here"
            />
            {tooLong && (
              <div className="demo-alert" role="alert">
                Over 8,000 characters.{" "}
                <a href="#formatter">Paste in the full formatter ↗</a>
              </div>
            )}
          </div>
          <div className="demo-result">
            <div>
              <span>Output</span>
              <button
                onClick={copy}
                aria-label="Copy playground output"
                aria-live="polite"
                disabled={!result.text}
              >
                {status === "Copied" ? (
                  <Check size={15} />
                ) : (
                  <Clipboard size={15} />
                )}
                {status || "Copy"}
              </button>
            </div>
            {result.hint ? (
              <p role="status">{result.hint}</p>
            ) : (
              <pre key={mode} tabIndex={0}>
                {result.text}
              </pre>
            )}
            {!!result.duplicates && <small>Duplicate keys preserved</small>}
          </div>
        </div>
      </div>
    </section>
  );
}
export function Landing({ transfer, motion }) {
  const [menu, showMenu] = useState(false);
  const [active, expand] = useState(-1);
  function scrollToSection(e) {
    showMenu(false);
    const href = e.currentTarget.hash;
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (location.hash !== href) {
      try {
        history.pushState(null, "", href);
      } catch {
        location.hash = href;
      }
    }
    const section = document.getElementById(href.slice(1));
    section?.focus({ preventScroll: true });
    section?.scrollIntoView({
      behavior:
        motion && !matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "smooth"
          : "instant",
    });
  }
  return (
    <div
      id="home"
      tabIndex={-1}
      className={"landing" + (motion ? "" : " still")}
      onKeyDown={(e) => {
        if (menu && e.key === "Escape") {
          showMenu(false);
          e.currentTarget.querySelector(".menu-trigger")?.focus();
        }
      }}
    >
      <div
        className="mast page-width"
        role="banner"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            showMenu(false);
        }}
      >
        <Brand />
        <div
          className={"home-nav" + (menu ? " menu-on" : "")}
          role="navigation"
          aria-label="Explore Bracify"
          id="home-nav"
        >
          {nav.map(([id, name]) => (
            <a key={name} href={"#" + id} onClick={scrollToSection}>
              {name}
            </a>
          ))}
        </div>
        <a className="launch" href="#formatter" onClick={() => showMenu(false)}>
          Launch app <ArrowUpRight size={17} />
        </a>
        <button
          aria-expanded={menu}
          aria-controls="home-nav"
          aria-label="Toggle navigation"
          className="menu-trigger"
          onClick={() => showMenu(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
      </div>
      <div role="main">
        <section className="lead page-width">
          <div className="headline">
            <h1 tabIndex={-1}>
              JSON, made
              <br />
              <em>beautiful.</em>
            </h1>
            <p>
              Format, validate, and visualize JSON in seconds.{" "}
              <br className="desktop-break" />
              Everything runs privately in your browser.
            </p>
            <div className="hero-actions">
              <a className="action" href="#formatter">
                Open formatter <ArrowRight size={20} />
              </a>
              <a
                className="text-link"
                href="#playground"
                onClick={scrollToSection}
              >
                Try playground <ArrowDown size={17} />
              </a>
            </div>
          </div>
          <div className="art" aria-hidden="true">
            <div className="model" />
          </div>
        </section>
        <section
          className="feature-list page-width"
          aria-label="Features"
          id="features"
          tabIndex={-1}
        >
          {features.map(([Icon, name, details]) => (
            <article key={name}>
              <Icon size={26} strokeWidth={1.7} />
              <h2>{name}</h2>
              <p>{details}</p>
            </article>
          ))}
        </section>
        <Playground transfer={transfer} />
        <section className="faq page-width" id="faq" tabIndex={-1}>
          <div>
            <div className="micro">
              <i />
              FAQ
            </div>
            <h2>
              Good to <em>know.</em>
            </h2>
          </div>
          <div className="answers">
            {questions.map(([q, a], i) => (
              <article key={q}>
                <h3>
                  <button
                    aria-expanded={active === i}
                    aria-controls={"answer" + i}
                    onClick={() => expand(active === i ? -1 : i)}
                  >
                    {q}
                    <Plus size={21} />
                  </button>
                </h3>
                <div hidden={active !== i} id={"answer" + i}>
                  <p>{a}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
      <div role="contentinfo" className="colophon page-width">
        <Brand />
        <span>
          Built with <span className="heart">♥</span> by <b>RHLIVERSE</b>
        </span>
        <a className="text-link" href="#home" onClick={scrollToSection}>
          Back to top <ArrowUp size={16} />
        </a>
      </div>
    </div>
  );
}
