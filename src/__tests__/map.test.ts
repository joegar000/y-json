import { jest } from "@jest/globals";
import * as Y from "yjs";

import {
  bindMap,
  getY,
  type JSON,
  type JSONObject,
  type JSONPrimitive,
  type YJSON,
} from "../index.ts";

function createBoundMap<T extends JSONObject = JSONObject>() {
  const yMap = new Y.Doc().getMap<YJSON>("root");
  return { map: bindMap<T>(yMap), yMap };
}

describe("bindMap", () => {
  describe("deleteProperty", () => {
    test("deletes string properties", () => {
      const { map, yMap } = createBoundMap();
      yMap.set("name", "Ada");

      expect(yMap.has("name")).toBe(true);
      expect(Reflect.deleteProperty(map, "name")).toBe(true);
      expect(yMap.has("name")).toBe(false);
    });

    test("accepts missing string properties", () => {
      const { map, yMap } = createBoundMap();

      expect(yMap.size).toBe(0);
      expect(Reflect.deleteProperty(map, "missing")).toBe(true);
      expect(yMap.size).toBe(0);
    });

    test("ignores symbol properties", () => {
      const { map, yMap } = createBoundMap();
      yMap.set("name", "Ada");

      expect(yMap.toJSON()).toEqual({ name: "Ada" });
      expect(Reflect.deleteProperty(map, Symbol("missing"))).toBe(true);
      expect(yMap.toJSON()).toEqual({ name: "Ada" });
    });
  });

  describe("get", () => {
    test("reads existing string properties", () => {
      const { map, yMap } = createBoundMap<{ name: string }>();
      yMap.set("name", "Ada");

      expect(map.name).toBe("Ada");
    });

    test("returns undefined for missing string and symbol properties", () => {
      const { map } = createBoundMap();

      expect(Reflect.get(map, "missing")).toBeUndefined();
      expect(Reflect.get(map, Symbol("missing"))).toBeUndefined();
    });

    test("exposes the backing Y.Map through getY", () => {
      const { map, yMap } = createBoundMap();

      expect(getY(map)).toBe(yMap);
    });
  });

  describe("has", () => {
    test("reports existing and missing string properties", () => {
      const { map, yMap } = createBoundMap();
      yMap.set("name", "Ada");

      expect("name" in map).toBe(true);
      expect("missing" in map).toBe(false);
    });

    test("reports unrelated symbols as missing", () => {
      const { map } = createBoundMap();

      expect(Symbol("missing") in map).toBe(false);
    });
  });

  describe("set", () => {
    test.each([
      ["null", null],
      ["boolean", true],
      ["number", 42],
      ["string", "value"],
    ] satisfies [string, JSONPrimitive][])(
      "sets a %s value",
      (_type, value) => {
        const { map, yMap } = createBoundMap<{ value: JSONPrimitive }>();

        map.value = value;

        expect(map.value).toBe(value);
        expect(yMap.toJSON()).toEqual({ value });
      },
    );

    test("sets nested object and array values", () => {
      type Value = {
        profile: { active: boolean; tags: string[] };
        items: Array<number | { label: string }>;
      };
      const { map, yMap } = createBoundMap<Value>();
      const profile = { active: true, tags: ["collaborative"] };
      const items = [1, { label: "two" }];

      map.profile = profile;
      map.items = items;

      expect(map).toEqual({ profile, items });
      expect(yMap.toJSON()).toEqual({ profile, items });
      expect(getY(map.profile)).toBeInstanceOf(Y.Map);
      expect(getY(map.profile.tags)).toBeInstanceOf(Y.Array);
      expect(getY(map.items)).toBeInstanceOf(Y.Array);
      expect(getY(map.items[1] as { label: string })).toBeInstanceOf(Y.Map);
    });

    test("rejects symbol properties", () => {
      const { map, yMap } = createBoundMap();

      expect(() => {
        Reflect.set(map, Symbol("value"), "value");
      }).toThrow(TypeError);
      expect(yMap.size).toBe(0);
    });

    test("rejects non-JSON values", () => {
      const { map, yMap } = createBoundMap();

      expect(() => {
        Reflect.set(map, "callback", jest.fn());
      }).toThrow(TypeError);
      expect(yMap.size).toBe(0);
    });
  });

  describe("ownKeys", () => {
    test("returns the Y.Map keys", () => {
      const { map, yMap } = createBoundMap();
      yMap.set("name", "Ada");
      yMap.set("active", true);

      expect(Reflect.ownKeys(map)).toEqual(["name", "active"]);
      expect(Object.keys(map)).toEqual(["name", "active"]);
      expect([...yMap.keys()]).toEqual(Object.keys(map));
    });
  });

  describe("getOwnPropertyDescriptor", () => {
    test("describes existing string properties", () => {
      const { map, yMap } = createBoundMap();
      yMap.set("name", "Ada");

      expect(Object.getOwnPropertyDescriptor(map, "name")).toEqual({
        configurable: true,
        enumerable: true,
        writable: true,
        value: "Ada",
      });
    });

    test("returns undefined for missing string and symbol properties", () => {
      const { map } = createBoundMap();

      expect(
        Object.getOwnPropertyDescriptor(map, "missing"),
      ).toBeUndefined();
      expect(
        Object.getOwnPropertyDescriptor(map, Symbol("missing")),
      ).toBeUndefined();
    });
  });

  describe("defineProperty", () => {
    test("rejects property definitions without changing the Y.Map", () => {
      const { map, yMap } = createBoundMap();
      yMap.set("name", "Ada");

      expect(
        Reflect.defineProperty(map, "name", { value: "Grace" }),
      ).toBe(false);
      expect(yMap.toJSON()).toEqual({ name: "Ada" });
    });
  });

  describe("preventExtensions", () => {
    test("rejects making the bound map non-extensible", () => {
      const { map } = createBoundMap();

      expect(Reflect.preventExtensions(map)).toBe(false);
      expect(Object.isExtensible(map)).toBe(true);
    });
  });

  describe("setPrototypeOf", () => {
    test("accepts setting the existing bound map prototype", () => {
      const { map } = createBoundMap();
      const originalPrototype = Object.getPrototypeOf(map);

      expect(originalPrototype).toBeNull();
      expect(Reflect.setPrototypeOf(map, originalPrototype)).toBe(true);
      expect(Object.getPrototypeOf(map)).toBe(originalPrototype);
    });

    test("rejects changing the bound map prototype", () => {
      const { map } = createBoundMap();
      const originalPrototype = Object.getPrototypeOf(map);

      expect(Reflect.setPrototypeOf(map, {})).toBe(false);
      expect(Object.getPrototypeOf(map)).toBe(originalPrototype);
    });
  });
});
