import { ABI } from "../kernel.js";
const tags = new Map(Object.entries({
  box: "div", row: "div", column: "div", text: "span", paragraph: "p",
  heading: "h1", button: "button", section: "section"
}));

// Normalize every node before touching a mounted DOM tree. The snapshot is
// independent of caller mutations and contains no executable scene code.
function prepare(n) {
  const tag = tags.get(n.kind);
  if (!tag) throw new Error("Unsupported DOM kind: " + n.kind);
  if (n.action !== undefined && tag !== "button")
    throw new Error("Actions require a button in DOM v1");
  const style = new Map();
  if (n.kind === "row" || n.kind === "column") {
    style.set("display", "flex");
    style.set("flex-direction", n.kind === "row" ? "row" : "column");
  }
  for (const [k,v] of Object.entries(n.style ?? {})) style.set(k,v);
  return {id:n.id,kind:n.kind,tag,text:n.text,action:n.action,style,
    children:(n.children ?? []).map(prepare)};
}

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
      let active = true, root = null, updating = false;
      function release(record) {
        record.live = false;
        if (record.click) record.el.removeEventListener("click",record.click);
        for (const child of record.children) release(child);
      }
      function build(n) {
        const el = doc.createElement(n.tag);
        const r = {el,id:n.id,kind:n.kind,style:new Map(),text:undefined,
          textNode:null,action:undefined,children:[],live:true,click:null};
        if (n.tag === "button") {
          el.type = "button";
          r.click = () => {
            if (active && r.live && !updating && r.action !== undefined) onAction(r.action,r.id);
          };
          el.addEventListener("click",r.click);
        }
        patch(r,n);
        return r;
      }
      function patch(r,n) {
        // Reapply declared properties when a style changes. Shorthand and
        // longhand CSS declarations can overlap; preserving declaration order matters.
        const old = [...r.style], next = [...n.style];
        const sameStyle = old.length === next.length &&
          old.every(([k,v],i) => k === next[i][0] && v === next[i][1]);
        if (!sameStyle) {
          for (const k of r.style.keys()) r.el.style.removeProperty(k);
          for (const [k,v] of n.style) r.el.style.setProperty(k,v);
          r.style = n.style;
        }
        if (r.text !== n.text) {
          if (n.text === undefined) {
            if (r.textNode) r.el.removeChild(r.textNode);
            r.textNode = null;
          } else if (r.textNode) r.textNode.data = n.text;
          else {
            r.textNode = doc.createTextNode(n.text);
            r.el.insertBefore(r.textNode,r.el.childNodes[0] ?? null);
          }
          r.text = n.text;
        }
        r.action = n.action;
        const prior = new Map(r.children.map(c => [c.id,c]));
        const children = [];
        for (const child of n.children) {
          const existing = prior.get(child.id);
          if (existing && existing.kind === child.kind) {
            prior.delete(child.id);
            patch(existing,child);
            children.push(existing);
          } else children.push(build(child));
        }
        for (const obsolete of prior.values()) {
          release(obsolete);
          r.el.removeChild(obsolete.el);
        }
        const offset = r.textNode ? 1 : 0;
        for (let i=0;i<children.length;i++) {
          const el = children[i].el;
          const before = r.el.childNodes[offset+i] ?? null;
          if (before !== el) {
            if (el.parentNode === r.el && r.el.isConnected && typeof r.el.moveBefore === "function")
              r.el.moveBefore(el,before);
            else r.el.insertBefore(el,before);
          }
        }
        r.children = children;
      }
      function update(next) {
        if (!active) throw new Error("Mount disposed");
        if (updating) throw new Error("Reentrant render update");
        updating = true;
        try {
          validate(next);
          const n = prepare(next.root);
          const focused = doc.activeElement;
          const wasInside = focused && root?.el.contains?.(focused);
          if (root && root.id === n.id && root.kind === n.kind) patch(root,n);
          else {
            const fresh = build(n);
            if (root) release(root);
            host.replaceChildren(fresh.el);
            root = fresh;
          }
          // Fallback for browsers where moving an existing node loses focus.
          if (wasInside && focused.isConnected && root.el.contains(focused) &&
              doc.activeElement !== focused &&
              (!doc.activeElement || doc.activeElement === doc.body))
            focused.focus({preventScroll:true});
        } finally { updating = false; }
      }
      const record = {host, dispose() {
        if (!active) return;
        if (updating) throw new Error("Render update in progress");
        if (root) release(root);
        host.replaceChildren();
        root = null;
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
