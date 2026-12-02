/** Trusted, synchronous plugin ABI v1. No platform dependencies. */
export const ABI = 1;
export function createKernel() {
  const plugins = new Map(), services = new Map();
  let busy = false;
  function exclusive(fn) {
    if (busy) throw new Error("Reentrant lifecycle operation");
    busy = true;
    try { return fn(); } finally { busy = false; }
  }
  function names(value, label) {
    if (!Array.isArray(value) || value.some(x => typeof x !== "string" || !x.trim()) ||
        new Set(value).size !== value.length) throw new TypeError("Invalid " + label);
    return [...value];
  }
  function get(name) {
    if (!services.has(name)) throw new Error("Missing service: " + name);
    return services.get(name).value;
  }
  function install(plugin) {
    return exclusive(() => {
      if (!plugin || plugin.abi !== ABI || typeof plugin.id !== "string" ||
          !plugin.id.trim() || typeof plugin.activate !== "function") throw new TypeError("Invalid plugin");
      const id = plugin.id;
      if (plugins.has(id)) throw new Error("Duplicate plugin: " + id);
      const requires = names(plugin.requires ?? [], "requires");
      const provides = names(plugin.provides ?? [], "provides");
      for (const name of requires) get(name);
      for (const name of provides) if (services.has(name)) throw new Error("Duplicate service: " + name);
      const context = Object.freeze({get(name) {
        if (!requires.includes(name)) throw new Error("Undeclared dependency: " + name);
        return get(name);
      }});
      const result = plugin.activate(context);
      try {
        if (!result || typeof result !== "object" || typeof result.then === "function" ||
            (result.dispose !== undefined && typeof result.dispose !== "function"))
          throw new TypeError("Activation must return synchronous services and optional dispose");
        const entries = Object.entries(result.services ?? {});
        if (entries.length !== provides.length || entries.some(([name, value]) =>
            !provides.includes(name) || value === undefined)) throw new Error("Service contract mismatch");
        const dispose = result.dispose;
        for (const [name, value] of entries) services.set(name, {id, value});
        plugins.set(id, {requires, provides, dispose});
      } catch (error) {
        if (typeof result?.dispose === "function") {
          try { result.dispose(); } catch (cleanup) { throw new AggregateError([error, cleanup]); }
        }
        throw error;
      }
    });
  }
  function uninstall(id) {
    return exclusive(() => {
      const plugin = plugins.get(id);
      if (!plugin) throw new Error("Unknown plugin: " + id);
      for (const [other, record] of plugins) {
        if (other !== id && record.requires.some(name => plugin.provides.includes(name)))
          throw new Error("Plugin in use by: " + other);
      }
      // A failing disposer leaves registration intact for explicit recovery.
      plugin.dispose?.();
      for (const name of plugin.provides) services.delete(name);
      plugins.delete(id);
    });
  }
  return Object.freeze({install, uninstall, get, has: name => services.has(name),
    list: () => [...plugins.keys()]});
}
