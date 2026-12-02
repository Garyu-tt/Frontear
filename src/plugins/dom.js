import { ABI } from "../kernel.js";
const tags = new Map(Object.entries({
  box: "div", row: "div", column: "div", text: "span", paragraph: "p",
  heading: "h1", button: "button", section: "section"
}));
export const domPlugin = Object.freeze({
  id: "frontear.dom", abi: ABI, requires: ["scene.v1"], provides: ["render.dom.v1"],
  activate({get}) {
    const {validate} = get("scene.v1");
    const mounts = new Set();
    let loaded = true;
    function mount(host, scene, onAction = () => {}) {
      if (!loaded) throw new Error("Renderer disposed");
      if (!host?.ownerDocument || typeof host.replaceChildren !== "function" ||
          typeof onAction !== "function") throw new TypeError("Invalid mount");
      if ([...mounts].some(m => m.host === host)) throw new Error("Host already mounted");
      const doc = host.ownerDocument;
      let generation = 0;
      function build(n, version) {
        const tag = tags.get(n.kind);
        if (!tag) throw new Error("Unsupported DOM kind: " + n.kind);
        const el = doc.createElement(tag);
        if (tag === "button") el.type = "button";
        if (n.kind === "row" || n.kind === "column") {
          el.style.setProperty("display", "flex");
          el.style.setProperty("flex-direction", n.kind === "row" ? "row" : "column");
        }
        for (const [key, value] of Object.entries(n.style ?? {})) el.style.setProperty(key, value);
        if (n.text !== undefined) el.textContent = n.text;
        if (n.action !== undefined) {
          if (tag !== "button") throw new Error("Actions require a button in DOM v1");
          el.addEventListener("click", () => { if (active && generation === version) onAction(n.action, n.id); });
        }
        for (const child of n.children ?? []) el.appendChild(build(child, version));
        return el;
      }
      let active = true;
      function update(next) {
        if (!active) throw new Error("Mount disposed");
        validate(next);
        const version = generation + 1;
        const root = build(next.root, version);
        host.replaceChildren(root);
        generation = version;
      }
      const record = {host, dispose() {
        if (!active) return;
        host.replaceChildren();
        active = false;
        mounts.delete(record);
      }};
      update(scene);
      mounts.add(record);
      return Object.freeze({update, dispose: record.dispose});
    }
    return {services: {"render.dom.v1": Object.freeze({mount})},
      dispose() { for (const record of [...mounts]) record.dispose(); loaded = false; }};
  }
});
