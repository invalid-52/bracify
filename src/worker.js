import { parse, print } from "./json";

// Vite bundles this module and the parser together, including for offline use.
self.onmessage = (e) => {
  const { source, indent, sort } = e.data;
  const result = parse(source);
  let rendered = {};
  if (result.root) {
    try {
      rendered = {
        text: print(result.root, indent, sort && !result.duplicates),
      };
    } catch (err) {
      rendered = { error: err.message };
    }
  }
  self.postMessage({ result, rendered });
};
