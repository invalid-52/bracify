import { useLayoutEffect, useRef } from "react";
import {
  EditorView,
  lineNumbers,
  keymap,
  highlightSpecialChars,
  placeholder,
  Decoration,
  MatchDecorator,
  ViewPlugin,
} from "@codemirror/view";
import {
  EditorState,
  EditorSelection,
  Compartment,
  Transaction,
} from "@codemirror/state";
import {
  history,
  historyKeymap,
  isolateHistory,
  redo,
  defaultKeymap,
  indentWithTab,
} from "@codemirror/commands";
import {
  HighlightStyle,
  syntaxHighlighting,
  foldGutter,
  foldKeymap,
  foldedRanges,
  unfoldEffect,
  indentUnit,
  bracketMatching,
} from "@codemirror/language";
import { openSearchPanel, searchKeymap, search } from "@codemirror/search";
import { json } from "@codemirror/lang-json";
import { tags } from "@lezer/highlight";

const colors = HighlightStyle.define([
  { tag: tags.propertyName, class: "tok-key" },
  { tag: tags.string, class: "tok-string" },
  { tag: tags.number, class: "tok-number" },
  { tag: tags.bool, class: "tok-boolean" },
  { tag: tags.null, class: "tok-null" },
]);

// Decorations are computed only for the visible viewport.
function highlights(words) {
  const patterns = words
    .split(",")
    .map((w) => w.trim())
    .filter(Boolean)
    .slice(0, 12)
    .map((w) => w.replace(/[.*+?^{}$()|[\]\\]/g, "\\$&"));
  if (!patterns.length) return [];
  const matcher = new MatchDecorator({
    regexp: new RegExp(patterns.join("|"), "gi"),
    decoration: Decoration.mark({ class: "word-hit" }),
  });
  return ViewPlugin.fromClass(
    class {
      constructor(view) {
        this.decorations = matcher.createDeco(view);
      }
      update(update) {
        this.decorations = matcher.updateDeco(update, this.decorations);
      }
    },
    { decorations: (x) => x.decorations },
  );
}

export default function Editor({
  api,
  value,
  readOnly = false,
  onEdit,
  onPosition,
  onPaste,
  options,
  issue,
}) {
  const host = useRef(),
    slots = useRef({
      options: new Compartment(),
      issue: new Compartment(),
      flash: new Compartment(),
    }),
    lastDoc = useRef(value),
    flashTimer = useRef();
  const callbacks = useRef();
  callbacks.current = { onEdit, onPosition, onPaste };
  useLayoutEffect(() => {
    const { options, issue, flash } = slots.current;
    const view = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          foldGutter({ openText: "⌄", closedText: "›" }),
          highlightSpecialChars(),
          json(),
          syntaxHighlighting(colors),
          bracketMatching(),
          EditorState.tabSize.of(2),
          EditorState.readOnly.of(readOnly),
          EditorView.editable.of(!readOnly),
          EditorView.contentAttributes.of({
            "aria-label": readOnly ? "JSON output" : "JSON input",
            spellcheck: "false",
            autocorrect: "off",
            autocapitalize: "off",
            tabindex: "0",
          }),
          EditorView.domEventHandlers({
            paste(event, editor) {
              if (readOnly) return false;
              return (
                callbacks.current.onPaste?.(
                  event,
                  editor.state.selection.main,
                ) ?? false
              );
            },
          }),
          search({ top: true }),
          options.of([]),
          issue.of([]),
          flash.of([]),
          ...(readOnly
            ? []
            : [history(), placeholder("Paste or drop JSON here…")]),
          keymap.of([
            ...(readOnly
              ? []
              : [
                  indentWithTab,
                  ...historyKeymap,
                  { win: "Ctrl-Shift-z", run: redo, preventDefault: true },
                ]),
            ...searchKeymap,
            ...foldKeymap,
            ...defaultKeymap,
          ]),
          EditorView.updateListener.of((u) => {
            if (u.docChanged && !readOnly) {
              const s = u.state.doc.toString();
              lastDoc.current = s;
              callbacks.current.onEdit(s);
            }
            if (u.selectionSet || u.docChanged) {
              const i = u.state.selection.main.head,
                line = u.state.doc.lineAt(i);
              callbacks.current.onPosition?.([line.number, i - line.from + 1]);
            }
          }),
        ],
      }),
    });
    api.current = {
      view,
      find() {
        openSearchPanel(view);
      },
      go(pos = 0) {
        this.reveal(pos, pos, { focus: true });
      },
      reveal(from = 0, to = from, { focus = false } = {}) {
        const len = view.state.doc.length;
        const a = Math.max(0, Math.min(len, from));
        const b = Math.max(a, Math.min(len, to));
        const effects = [];
        const folds = foldedRanges(view.state);
        folds.between(a, b, (fFrom, fTo) => {
          effects.push(unfoldEffect.of({ from: fFrom, to: fTo }));
        });
        if (a < b) {
          const doc = view.state.doc;
          const highlight = Decoration.set([
            Decoration.mark({ class: "range-hit" }).range(a, b),
          ]);
          effects.push(
            flash.reconfigure(
              EditorView.decorations.compute(["doc"], (state) =>
                state.doc === doc ? highlight : Decoration.none,
              ),
            ),
          );
        } else effects.push(flash.reconfigure([]));
        view.dispatch({
          selection: EditorSelection.range(a, b),
          effects: [
            ...effects,
            EditorView.scrollIntoView(EditorSelection.range(a, b), {
              y: "center",
            }),
          ],
        });
        clearTimeout(flashTimer.current);
        if (a < b) {
          flashTimer.current = setTimeout(() => {
            if (api.current?.view === view) {
              view.dispatch({ effects: flash.reconfigure([]) });
            }
          }, 1500);
        }
        if (focus) view.focus();
      },
      replace(s) {
        if (lastDoc.current === s && view.state.doc.toString() === s) return;
        lastDoc.current = s;
        view.dispatch({
          changes: { from: 0, to: view.state.doc.length, insert: s },
          selection: { anchor: 0 },
          scrollIntoView: true,
          annotations: [
            Transaction.addToHistory.of(!readOnly),
            isolateHistory.of("full"),
          ],
        });
      },
    };
    return () => {
      clearTimeout(flashTimer.current);
      api.current = null;
      view.destroy();
    };
  }, []);
  useLayoutEffect(() => {
    if (lastDoc.current === value) return;
    api.current.replace(value);
  }, [value]);
  useLayoutEffect(() => {
    const { view } = api.current;
    view.dispatch({
      effects: slots.current.options.reconfigure([
        indentUnit.of(options.indent),
        ...(options.wrap ? [EditorView.lineWrapping] : []),
        highlights(options.words),
      ]),
    });
  }, [options.indent, options.words, options.wrap]);
  useLayoutEffect(() => {
    const { view } = api.current;
    view.dispatch({
      effects: slots.current.issue.reconfigure(
        issue
          ? [
              EditorView.contentAttributes.of({ "aria-invalid": "true" }),
              EditorView.decorations.compute(["doc"], ({ doc }) =>
                issue <= doc.lines
                  ? Decoration.set([
                      Decoration.line({ class: "error-line" }).range(
                        doc.line(issue).from,
                      ),
                    ])
                  : Decoration.none,
              ),
            ]
          : [],
      ),
    });
  }, [issue]);
  return <div ref={host} className="editor" />;
}
