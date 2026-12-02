import { ABI } from "../kernel.js";
const kinds = /^[a-z][a-z0-9-]*$/;
const plain = x => x !== null && typeof x === "object" && (Object.getPrototypeOf(x) === Object.prototype || Object.getPrototypeOf(x) === null);
export function validateScene(scene) {
  const ids = new Set();
  function visit(n, depth) {
    if (depth > 128 || !plain(n) || typeof n.id !== "string" || !n.id ||
        ids.has(n.id) || typeof n.kind !== "string" || !kinds.test(n.kind))
      throw new TypeError("Invalid scene node or duplicate id");
    ids.add(n.id);
    for (const key of Object.keys(n)) if (!["id","kind","text","style","action","children"].includes(key))
      throw new TypeError("Unknown scene field: " + key);
    if (n.text !== undefined && typeof n.text !== "string") throw new TypeError("Invalid text");
    if (n.action !== undefined && (typeof n.action !== "string" || !n.action)) throw new TypeError("Invalid action");
    if (n.style !== undefined && (!plain(n.style) || Object.entries(n.style).some(([k,v]) =>
      !/^(?:--[a-zA-Z0-9_-]+|[a-z][a-z0-9-]*)$/.test(k) || typeof v !== "string")))
      throw new TypeError("Invalid style");
    if (n.children !== undefined && !Array.isArray(n.children)) throw new TypeError("Invalid children");
    for (const child of n.children ?? []) visit(child, depth + 1);
  }
  if (!plain(scene) || scene.version !== 1 || Object.keys(scene).some(k => !["version","root"].includes(k)))
    throw new TypeError("Unsupported scene format");
  visit(scene.root, 0);
  return scene;
}
export const scenePlugin = Object.freeze({
  id: "frontear.scene", abi: ABI, provides: ["scene.v1"],
  activate: () => ({services: {"scene.v1": Object.freeze({validate: validateScene})}})
});
