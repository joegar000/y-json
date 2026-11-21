import * as Y from "yjs";

import {
  bindArray,
  getY,
  type JSON,
  type JSONPrimitive,
  type YJSON,
} from "../index.ts";

function createBoundArray<T extends JSON>(values: YJSON[] = []) {
  const yArray = new Y.Doc().getArray<YJSON>("root");
  yArray.insert(0, values);
  return { array: bindArray<T>(yArray), yArray };
}

function expectState(
  array: JSON[],
  yArray: Y.Array<YJSON>,
  expected: JSON[],
) {
  expect(array).toEqual(expected);
  expect(yArray.toJSON()).toEqual(expected);
}

describe("bindArray", () => {
  describe("indexed access", () => {
    test.each([
      ["null", null],
      ["boolean", true],
      ["number", 42],
      ["string", "value"],
    ] satisfies [string, JSONPrimitive][])(
      "sets an existing index to a %s value",
      (_type, value) => {
        const { array, yArray } = createBoundArray<JSONPrimitive>([0]);

        array[0] = value;

        expectState(array, yArray, [value]);
      },
    );

    test("appends a value at the index equal to the array length", () => {
      const { array, yArray } = createBoundArray<number>([1, 2]);

      array[2] = 3;

      expectState(array, yArray, [1, 2, 3]);
    });

    test("sets an object containing nested objects and arrays", () => {
      type Value = {
        profile: { active: boolean };
        tags: string[];
      };
      const { array, yArray } = createBoundArray<Value>();

      array[0] = {
        profile: { active: true },
        tags: ["collaborative", "local-first"],
      };

      expectState(array, yArray, [
        {
          profile: { active: true },
          tags: ["collaborative", "local-first"],
        },
      ]);
      expect(getY(array[0])).toBeInstanceOf(Y.Map);
      expect(getY(array[0].profile)).toBeInstanceOf(Y.Map);
      expect(getY(array[0].tags)).toBeInstanceOf(Y.Array);
    });

    test("sets an array containing nested objects and arrays", () => {
      type Value = [number, { label: string }, string[]];
      const { array, yArray } = createBoundArray<Value>();

      array[0] = [1, { label: "two" }, ["three"]];

      expectState(array, yArray, [[1, { label: "two" }, ["three"]]]);
      expect(getY(array[0])).toBeInstanceOf(Y.Array);
      expect(getY(array[0][1])).toBeInstanceOf(Y.Map);
      expect(getY(array[0][2])).toBeInstanceOf(Y.Array);
    });

    test("rejects sparse indexes", () => {
      const { array, yArray } = createBoundArray<number>([1, 2]);

      expect(() => {
        array[3] = 4;
      }).toThrow(RangeError);
      expectState(array, yArray, [1, 2]);
    });
  });

  describe("array spread", () => {
    test("spreads primitive values", () => {
      const { array } = createBoundArray<JSONPrimitive>([
        null,
        true,
        42,
        "value",
      ]);

      expect([...array]).toEqual([null, true, 42, "value"]);
    });

    test("spreads bound objects and arrays", () => {
      type Value = { label: string } | number[];
      const { array } = createBoundArray<Value>();
      array.push({ label: "object" }, [1, 2]);

      const spread = [...array];

      expect(spread).toEqual([{ label: "object" }, [1, 2]]);
      expect(getY(spread[0] as { label: string })).toBeInstanceOf(Y.Map);
      expect(getY(spread[1] as number[])).toBeInstanceOf(Y.Array);
    });
  });

  describe("push", () => {
    test("accepts no items", () => {
      const { array, yArray } = createBoundArray<number>([1]);

      expect(array.push()).toBe(1);
      expectState(array, yArray, [1]);
    });

    test("accepts one item", () => {
      const { array, yArray } = createBoundArray<number>([1]);

      expect(array.push(2)).toBe(2);
      expectState(array, yArray, [1, 2]);
    });

    test("accepts multiple items", () => {
      const { array, yArray } = createBoundArray<number>([1]);

      expect(array.push(2, 3)).toBe(3);
      expectState(array, yArray, [1, 2, 3]);
    });
  });

  describe("pop", () => {
    test("returns undefined for an empty array", () => {
      const { array, yArray } = createBoundArray<number>();

      expect(array.pop()).toBeUndefined();
      expectState(array, yArray, []);
    });

    test("removes and returns the last item", () => {
      const { array, yArray } = createBoundArray<number>([1, 2]);

      expect(array.pop()).toBe(2);
      expectState(array, yArray, [1]);
    });
  });

  describe("shift", () => {
    test("returns undefined for an empty array", () => {
      const { array, yArray } = createBoundArray<number>();

      expect(array.shift()).toBeUndefined();
      expectState(array, yArray, []);
    });

    test("removes and returns the first item", () => {
      const { array, yArray } = createBoundArray<number>([1, 2]);

      expect(array.shift()).toBe(1);
      expectState(array, yArray, [2]);
    });
  });

  describe("unshift", () => {
    test("accepts no items", () => {
      const { array, yArray } = createBoundArray<number>([2]);

      expect(array.unshift()).toBe(1);
      expectState(array, yArray, [2]);
    });

    test("accepts one item", () => {
      const { array, yArray } = createBoundArray<number>([2]);

      expect(array.unshift(1)).toBe(2);
      expectState(array, yArray, [1, 2]);
    });

    test("accepts multiple items", () => {
      const { array, yArray } = createBoundArray<number>([3]);

      expect(array.unshift(1, 2)).toBe(3);
      expectState(array, yArray, [1, 2, 3]);
    });
  });

  describe("splice", () => {
    test("accepts no parameters", () => {
      const { array, yArray } = createBoundArray<number>([1, 2, 3]);

      const removed = Reflect.apply(array.splice, array, []) as number[];

      expect(removed).toEqual([]);
      expectState(array, yArray, [1, 2, 3]);
    });

    test("accepts only start", () => {
      const { array, yArray } = createBoundArray<number>([1, 2, 3, 4]);

      expect(array.splice(2)).toEqual([3, 4]);
      expectState(array, yArray, [1, 2]);
    });

    test("accepts start and deleteCount", () => {
      const { array, yArray } = createBoundArray<number>([1, 2, 3, 4]);

      expect(array.splice(1, 2)).toEqual([2, 3]);
      expectState(array, yArray, [1, 4]);
    });

    test("accepts start, deleteCount, and items", () => {
      const { array, yArray } = createBoundArray<number>([1, 2, 3, 4]);

      expect(array.splice(1, 2, 8, 9)).toEqual([2, 3]);
      expectState(array, yArray, [1, 8, 9, 4]);
    });

    test("inserts items when deleteCount is zero", () => {
      const { array, yArray } = createBoundArray<number>([1, 3]);

      expect(array.splice(1, 0, 2)).toEqual([]);
      expectState(array, yArray, [1, 2, 3]);
    });

    test("treats an explicit undefined deleteCount as zero", () => {
      const { array, yArray } = createBoundArray<number>([1, 2, 3]);

      expect(array.splice(1, undefined)).toEqual([]);
      expectState(array, yArray, [1, 2, 3]);
    });

    test("normalizes a negative start", () => {
      const { array, yArray } = createBoundArray<number>([1, 2, 3, 4]);

      expect(array.splice(-2, 1)).toEqual([3]);
      expectState(array, yArray, [1, 2, 4]);
    });
  });

  describe("reverse", () => {
    test("reverses the items and returns the bound array", () => {
      const { array, yArray } = createBoundArray<number>([1, 2, 3]);

      expect(array.reverse()).toBe(array);
      expectState(array, yArray, [3, 2, 1]);
    });

    test("supports an empty array", () => {
      const { array, yArray } = createBoundArray<number>();

      expect(array.reverse()).toBe(array);
      expectState(array, yArray, []);
    });
  });

  describe("sort", () => {
    test("accepts no compare function", () => {
      const { array, yArray } = createBoundArray<number>([10, 2, 1]);

      expect(array.sort()).toBe(array);
      expectState(array, yArray, [1, 10, 2]);
    });

    test("accepts a compare function", () => {
      const { array, yArray } = createBoundArray<number>([10, 2, 1]);

      expect(array.sort((left, right) => left - right)).toBe(array);
      expectState(array, yArray, [1, 2, 10]);
    });
  });

  describe("fill", () => {
    test("accepts only value", () => {
      const { array, yArray } = createBoundArray<number>([1, 2, 3]);

      expect(array.fill(0)).toBe(array);
      expectState(array, yArray, [0, 0, 0]);
    });

    test("accepts value and start", () => {
      const { array, yArray } = createBoundArray<number>([1, 2, 3, 4]);

      expect(array.fill(0, 2)).toBe(array);
      expectState(array, yArray, [1, 2, 0, 0]);
    });

    test("accepts value, start, and end", () => {
      const { array, yArray } = createBoundArray<number>([1, 2, 3, 4]);

      expect(array.fill(0, 1, 3)).toBe(array);
      expectState(array, yArray, [1, 0, 0, 4]);
    });

    test("normalizes negative start and end values", () => {
      const { array, yArray } = createBoundArray<number>([1, 2, 3, 4]);

      expect(array.fill(0, -3, -1)).toBe(array);
      expectState(array, yArray, [1, 0, 0, 4]);
    });
  });

  describe("copyWithin", () => {
    test("accepts target and start", () => {
      const { array, yArray } = createBoundArray<number>([1, 2, 3, 4]);

      expect(array.copyWithin(1, 2)).toBe(array);
      expectState(array, yArray, [1, 3, 4, 4]);
    });

    test("accepts target, start, and end", () => {
      const { array, yArray } = createBoundArray<number>([1, 2, 3, 4]);

      expect(array.copyWithin(0, 2, 3)).toBe(array);
      expectState(array, yArray, [3, 2, 3, 4]);
    });

    test("copies overlapping ranges from the original values", () => {
      const { array, yArray } = createBoundArray<number>([1, 2, 3, 4]);

      expect(array.copyWithin(1, 0, 3)).toBe(array);
      expectState(array, yArray, [1, 1, 2, 3]);
    });

    test("normalizes negative target, start, and end values", () => {
      const { array, yArray } = createBoundArray<number>([1, 2, 3, 4]);

      expect(array.copyWithin(-2, -4, -2)).toBe(array);
      expectState(array, yArray, [1, 2, 1, 2]);
    });
  });

  describe("length", () => {
    test("truncates the array", () => {
      const { array, yArray } = createBoundArray<number>([1, 2, 3]);

      array.length = 2;

      expectState(array, yArray, [1, 2]);
    });

    test("rejects extending the array", () => {
      const { array, yArray } = createBoundArray<number>([1, 2]);

      expect(() => {
        array.length = 3;
      }).toThrow(RangeError);
      expectState(array, yArray, [1, 2]);
    });
  });

  describe("Object.keys", () => {
    test("returns the array indexes", () => {
      const { array } = createBoundArray<number>([1, 2]);

      expect(Object.keys(array)).toEqual(["0", "1"]);
    });
  });

  describe("getY", () => {
    test("returns the backing Y.Array", () => {
      const { array, yArray } = createBoundArray<number>([1, 2]);

      expect(getY(array)).toBe(yArray);
    });
  });
});
