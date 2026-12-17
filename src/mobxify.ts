import type {
  BoundArray,
  BoundJSON,
  BoundMap,
  JSON,
  JSONObject,
} from "./types.ts";
import { $Y } from "./symbol.ts";
import { createAtom, type IAtom, observable, transaction } from "mobx";
import { getArrayIndex } from "./array.ts";
import { getY } from "./backing.ts";

const $mobxified = Symbol();

export function mobxify<O>(obj: O): O {
  if (typeof obj !== "object" || obj === null) return obj;
  if (cache.has(obj)) return cache.get(obj);

  if (!($Y in obj) || $mobxified in obj) return obj;

  if (!cache.has(obj)) {
    if (Array.isArray(obj)) cache.set(obj, mobxifyArray(obj as BoundArray));
    else cache.set(obj, mobxifyMap(obj as BoundMap));
  }

  return cache.get(obj)!;
}

const cache = new WeakMap<BoundJSON<any>, BoundJSON<any>>();

function mobxifyMap(map: BoundMap<JSONObject>): typeof map {
  const y = getY(map);
  const propertyAtoms = new Map<string, IAtom>();
  const hasAtoms = new Map<string, IAtom>();
  const keysAtom = createAtom("Y.Map.keys()");
  const getPropertyAtom = (property: string) => {
    let atom = propertyAtoms.get(property);
    if (!atom) {
      atom = createAtom(`Y.Map.${property}`, undefined, () => {
        if (propertyAtoms.get(property) === atom)
          propertyAtoms.delete(property);
      });
      propertyAtoms.set(property, atom);
    }
    return atom;
  };
  const getHasAtom = (property: string) => {
    let atom = hasAtoms.get(property);
    if (!atom) {
      atom = createAtom(`Y.Map.has.${property}`, undefined, () => {
        if (hasAtoms.get(property) === atom) hasAtoms.delete(property);
      });
      hasAtoms.set(property, atom);
    }
    return atom;
  };

  const proxy = new Proxy(map, {
    get(target, p, receiver) {
      if (p === $mobxified) return true;
      if (typeof p === "string") getPropertyAtom(p).reportObserved();
      return mobxify(Reflect.get(target, p, receiver));
    },
    has(target, property) {
      if (property === $mobxified) return true;
      if (typeof property === "string") getHasAtom(property).reportObserved();
      return Reflect.has(target, property);
    },
    ownKeys(target) {
      keysAtom.reportObserved();
      return Reflect.ownKeys(target);
    },
  });
  y.observe((event) => {
    transaction(() => {
      for (const [key, change] of event.changes.keys) {
        propertyAtoms.get(key)?.reportChanged();

        if (["add", "delete"].includes(change.action)) {
          keysAtom.reportChanged();
          hasAtoms.get(key)?.reportChanged();
        }
      }
    });
  });
  return proxy;
}

function observableIfObject<T>(value: T): T {
  return value !== null && typeof value === "object"
    ? observable(value)
    : value;
}

function mobxifyArray<B extends BoundArray<JSON>>(arr: B): B {
  const y = getY(arr);
  // mobx also only uses one array atom
  const arrayAtom = createAtom("Y.Array");
  const arrayMutators = new Set([
    "push",
    "pop",
    "shift",
    "unshift",
    "splice",
    "reverse",
    "sort",
    "fill",
    "copyWithin",
  ]);
  const methodWrappers = new Map<
    (...args: any[]) => any,
    (...args: any[]) => any
  >();

  const proxy = new Proxy(arr, {
    get(target, p, receiver) {
      if (p === $mobxified) return true;
      if (p === "length") {
        arrayAtom.reportObserved();
        return Reflect.get(target, p, receiver);
      }

      if (arrayMutators.has(p as string)) {
        const method = Reflect.get(target, p, receiver) as (
          ...args: any[]
        ) => any;
        if (!methodWrappers.has(method)) {
          if (p === "splice") {
            methodWrappers.set(method, (...args: any[]) => {
              return Reflect.apply(method, receiver, args).map(
                observableIfObject,
              );
            });
          } else if (p === "pop" || p === "shift") {
            methodWrappers.set(method, (...args: any[]) => {
              return observableIfObject(Reflect.apply(method, receiver, args));
            });
          } else {
            methodWrappers.set(method, (...args: any[]) => {
              return mobxify(Reflect.apply(method, receiver, args));
            });
          }
        }

        return methodWrappers.get(method);
      }

      const index = getArrayIndex(p);

      if (index === undefined) return Reflect.get(target, p, receiver);
      arrayAtom.reportObserved();

      return mobxify(Reflect.get(target, p, receiver) as BoundJSON<JSON>);
    },
    has(target, property) {
      if (property === $mobxified) return true;
      return Reflect.has(target, property);
    },
  });
  y.observe(() => {
    arrayAtom.reportChanged();
  });
  return proxy;
}
