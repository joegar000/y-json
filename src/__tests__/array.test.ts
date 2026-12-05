import * as Y from "yjs";

import {
  bindArray,
  getY,
  type JSON,
  type JSONPrimitive,
  type YJSON,
} from "../index.ts";
import { $Y } from "../symbol.ts";

function createBoundArray<T extends JSON>(values: YJSON[] = []) {
  const yArray = new Y.Doc().getArray<YJSON>("root");
  yArray.insert(0, values);
  return { array: bindArray<T>(yArray), yArray };
}

function expectSameState(
  array: JSON[],
  yArray: Y.Array<YJSON>,
  regularArray: JSON[],
) {
  expect(array).toEqual(regularArray);
  expect(yArray.toJSON()).toEqual(regularArray);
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
        const regularArray: JSONPrimitive[] = [0];
        const { array, yArray } =
          createBoundArray<JSONPrimitive>(regularArray);

        array[0] = value;
        regularArray[0] = value;

        expectSameState(array, yArray, regularArray);
      },
    );

    test("appends a value at the index equal to the array length", () => {
      const regularArray = [1, 2];
      const { array, yArray } = createBoundArray<number>(regularArray);

      array[2] = 3;
      regularArray[2] = 3;

      expectSameState(array, yArray, regularArray);
    });

    test("sets an object containing nested objects and arrays", () => {
      type Value = {
        profile: { active: boolean };
        tags: string[];
      };
      const value: Value = {
        profile: { active: true },
        tags: ["collaborative", "local-first"],
      };
      const regularArray: Value[] = [];
      const { array, yArray } = createBoundArray<Value>();

      array[0] = value;
      regularArray[0] = value;

      expectSameState(array, yArray, regularArray);
      expect(getY(array[0])).toBeInstanceOf(Y.Map);
      expect(getY(array[0].profile)).toBeInstanceOf(Y.Map);
      expect(getY(array[0].tags)).toBeInstanceOf(Y.Array);
    });

    test("sets an array containing nested objects and arrays", () => {
      type Value = [number, { label: string }, string[]];
      const value: Value = [1, { label: "two" }, ["three"]];
      const regularArray: Value[] = [];
      const { array, yArray } = createBoundArray<Value>();

      array[0] = value;
      regularArray[0] = value;

      expectSameState(array, yArray, regularArray);
      expect(getY(array[0])).toBeInstanceOf(Y.Array);
      expect(getY(array[0][1])).toBeInstanceOf(Y.Map);
      expect(getY(array[0][2])).toBeInstanceOf(Y.Array);
    });

    test("rejects sparse indexes even though regular arrays permit them", () => {
      const regularArray = [1, 2];
      const original = regularArray.slice();
      const { array, yArray } = createBoundArray<number>(regularArray);

      regularArray[3] = 4;

      expect(() => {
        array[3] = 4;
      }).toThrow(RangeError);
      expect(array).not.toEqual(regularArray);
      expectSameState(array, yArray, original);
    });
  });

  describe("array spread", () => {
    test("spreads primitive values", () => {
      const regularArray: JSONPrimitive[] = [null, true, 42, "value"];
      const { array } = createBoundArray<JSONPrimitive>(regularArray);

      expect([...array]).toEqual([...regularArray]);
    });

    test("spreads bound objects and arrays", () => {
      type Value = { label: string } | number[];
      const values: Value[] = [{ label: "object" }, [1, 2]];
      const regularArray: Value[] = [];
      const { array, yArray } = createBoundArray<Value>();
      array.push(...values);
      regularArray.push(...values);

      const spread = [...array];
      const regularSpread = [...regularArray];

      expect(spread).toEqual(regularSpread);
      expectSameState(array, yArray, regularArray);
      expect(getY(spread[0] as { label: string })).toBeInstanceOf(Y.Map);
      expect(getY(spread[1] as number[])).toBeInstanceOf(Y.Array);
    });
  });

  describe("push", () => {
    test("accepts no items", () => {
      const regularArray = [1];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.push()).toBe(regularArray.push());
      expectSameState(array, yArray, regularArray);
    });

    test("accepts one item", () => {
      const regularArray = [1];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.push(2)).toBe(regularArray.push(2));
      expectSameState(array, yArray, regularArray);
    });

    test("accepts multiple items", () => {
      const regularArray = [1];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.push(2, 3)).toBe(regularArray.push(2, 3));
      expectSameState(array, yArray, regularArray);
    });
  });

  describe("pop", () => {
    test("returns undefined for an empty array", () => {
      const regularArray: number[] = [];
      const { array, yArray } = createBoundArray<number>();

      expect(array.pop()).toBe(regularArray.pop());
      expectSameState(array, yArray, regularArray);
    });

    test("removes and returns the last item", () => {
      const regularArray = [1, 2];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.pop()).toBe(regularArray.pop());
      expectSameState(array, yArray, regularArray);
    });

    test("returns a plain object when removing an object", () => {
      const { array } = createBoundArray<{ name: string }>();
      array.push({ name: "Ada" });

      const removed = array.pop()!;

      // A deleted Y.Map cannot back a readable return value.
      expect(removed).toEqual({ name: "Ada" });
      expect($Y in removed).toBe(false);
    });
  });

  describe("shift", () => {
    test("returns undefined for an empty array", () => {
      const regularArray: number[] = [];
      const { array, yArray } = createBoundArray<number>();

      expect(array.shift()).toBe(regularArray.shift());
      expectSameState(array, yArray, regularArray);
    });

    test("removes and returns the first item", () => {
      const regularArray = [1, 2];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.shift()).toBe(regularArray.shift());
      expectSameState(array, yArray, regularArray);
    });

    test("returns a plain object when removing an object", () => {
      const { array } = createBoundArray<{ name: string }>();
      array.push({ name: "Ada" });

      const removed = array.shift()!;

      // A deleted Y.Map cannot back a readable return value.
      expect(removed).toEqual({ name: "Ada" });
      expect($Y in removed).toBe(false);
    });
  });

  describe("unshift", () => {
    test("accepts no items", () => {
      const regularArray = [2];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.unshift()).toBe(regularArray.unshift());
      expectSameState(array, yArray, regularArray);
    });

    test("accepts one item", () => {
      const regularArray = [2];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.unshift(1)).toBe(regularArray.unshift(1));
      expectSameState(array, yArray, regularArray);
    });

    test("accepts multiple items", () => {
      const regularArray = [3];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.unshift(1, 2)).toBe(regularArray.unshift(1, 2));
      expectSameState(array, yArray, regularArray);
    });
  });

  describe("splice", () => {
    test("accepts no parameters", () => {
      const regularArray = [1, 2, 3];
      const { array, yArray } = createBoundArray<number>(regularArray);

      const removed = Reflect.apply(array.splice, array, []) as number[];
      const regularRemoved = Reflect.apply(
        regularArray.splice,
        regularArray,
        [],
      ) as number[];

      expect(removed).toEqual(regularRemoved);
      expectSameState(array, yArray, regularArray);
    });

    test("accepts only start", () => {
      const regularArray = [1, 2, 3, 4];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.splice(2)).toEqual(regularArray.splice(2));
      expectSameState(array, yArray, regularArray);
    });

    test("accepts start and deleteCount", () => {
      const regularArray = [1, 2, 3, 4];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.splice(1, 2)).toEqual(regularArray.splice(1, 2));
      expectSameState(array, yArray, regularArray);
    });

    test("accepts start, deleteCount, and items", () => {
      const regularArray = [1, 2, 3, 4];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.splice(1, 2, 8, 9)).toEqual(
        regularArray.splice(1, 2, 8, 9),
      );
      expectSameState(array, yArray, regularArray);
    });

    test("inserts items when deleteCount is zero", () => {
      const regularArray = [1, 3];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.splice(1, 0, 2)).toEqual(regularArray.splice(1, 0, 2));
      expectSameState(array, yArray, regularArray);
    });

    test("treats an explicit undefined deleteCount as zero", () => {
      const regularArray = [1, 2, 3];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.splice(1, undefined)).toEqual(
        regularArray.splice(1, undefined),
      );
      expectSameState(array, yArray, regularArray);
    });

    test("normalizes a negative start", () => {
      const regularArray = [1, 2, 3, 4];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.splice(-2, 1)).toEqual(regularArray.splice(-2, 1));
      expectSameState(array, yArray, regularArray);
    });

    test("returns plain objects when removing objects", () => {
      const { array } = createBoundArray<{ name: string }>();
      array.push({ name: "Ada" });

      const [removed] = array.splice(0, 1);

      // A deleted Y.Map cannot back a readable return value.
      expect(removed).toEqual({ name: "Ada" });
      expect($Y in removed).toBe(false);
    });
  });

  describe("reverse", () => {
    test("reverses the items and returns the bound array", () => {
      const regularArray = [1, 2, 3];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.reverse()).toBe(array);
      expect(regularArray.reverse()).toBe(regularArray);
      expectSameState(array, yArray, regularArray);
    });

    test("supports an empty array", () => {
      const regularArray: number[] = [];
      const { array, yArray } = createBoundArray<number>();

      expect(array.reverse()).toBe(array);
      expect(regularArray.reverse()).toBe(regularArray);
      expectSameState(array, yArray, regularArray);
    });
  });

  describe("sort", () => {
    test("accepts no compare function", () => {
      const regularArray = [10, 2, 1];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.sort()).toBe(array);
      expect(regularArray.sort()).toBe(regularArray);
      expectSameState(array, yArray, regularArray);
    });

    test("accepts a compare function", () => {
      const compare = (left: number, right: number) => left - right;
      const regularArray = [10, 2, 1];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.sort(compare)).toBe(array);
      expect(regularArray.sort(compare)).toBe(regularArray);
      expectSameState(array, yArray, regularArray);
    });
  });

  describe("fill", () => {
    test("accepts only value", () => {
      const regularArray = [1, 2, 3];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.fill(0)).toBe(array);
      expect(regularArray.fill(0)).toBe(regularArray);
      expectSameState(array, yArray, regularArray);
    });

    test("accepts value and start", () => {
      const regularArray = [1, 2, 3, 4];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.fill(0, 2)).toBe(array);
      expect(regularArray.fill(0, 2)).toBe(regularArray);
      expectSameState(array, yArray, regularArray);
    });

    test("accepts value, start, and end", () => {
      const regularArray = [1, 2, 3, 4];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.fill(0, 1, 3)).toBe(array);
      expect(regularArray.fill(0, 1, 3)).toBe(regularArray);
      expectSameState(array, yArray, regularArray);
    });

    test("normalizes negative start and end values", () => {
      const regularArray = [1, 2, 3, 4];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.fill(0, -3, -1)).toBe(array);
      expect(regularArray.fill(0, -3, -1)).toBe(regularArray);
      expectSameState(array, yArray, regularArray);
    });
  });

  describe("copyWithin", () => {
    test("accepts target and start", () => {
      const regularArray = [1, 2, 3, 4];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.copyWithin(1, 2)).toBe(array);
      expect(regularArray.copyWithin(1, 2)).toBe(regularArray);
      expectSameState(array, yArray, regularArray);
    });

    test("accepts target, start, and end", () => {
      const regularArray = [1, 2, 3, 4];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.copyWithin(0, 2, 3)).toBe(array);
      expect(regularArray.copyWithin(0, 2, 3)).toBe(regularArray);
      expectSameState(array, yArray, regularArray);
    });

    test("copies overlapping ranges from the original values", () => {
      const regularArray = [1, 2, 3, 4];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.copyWithin(1, 0, 3)).toBe(array);
      expect(regularArray.copyWithin(1, 0, 3)).toBe(regularArray);
      expectSameState(array, yArray, regularArray);
    });

    test("normalizes negative target, start, and end values", () => {
      const regularArray = [1, 2, 3, 4];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expect(array.copyWithin(-2, -4, -2)).toBe(array);
      expect(regularArray.copyWithin(-2, -4, -2)).toBe(regularArray);
      expectSameState(array, yArray, regularArray);
    });
  });

  describe("length", () => {
    test("truncates the array", () => {
      const regularArray = [1, 2, 3];
      const { array, yArray } = createBoundArray<number>(regularArray);

      array.length = 2;
      regularArray.length = 2;

      expectSameState(array, yArray, regularArray);
    });

    test("rejects extending the array even though regular arrays permit it", () => {
      const regularArray = [1, 2];
      const original = regularArray.slice();
      const { array, yArray } = createBoundArray<number>(regularArray);

      regularArray.length = 3;

      expect(() => {
        array.length = 3;
      }).toThrow(RangeError);
      expect(array.length).not.toBe(regularArray.length);
      expectSameState(array, yArray, original);
    });
  });

  describe("Object.keys", () => {
    test("returns the same indexes as a regular array", () => {
      const regularArray = [1, 2];
      const { array } = createBoundArray<number>(regularArray);

      expect(Object.keys(array)).toEqual(Object.keys(regularArray));
    });
  });

  describe("setPrototypeOf", () => {
    test("accepts setting the existing array prototype", () => {
      const regularArray = [1, 2];
      const { array, yArray } = createBoundArray<number>(regularArray);
      const originalPrototype = Object.getPrototypeOf(array);

      expect(originalPrototype).toBe(Array.prototype);
      expect(Reflect.setPrototypeOf(array, originalPrototype)).toBe(true);
      expect(Object.getPrototypeOf(array)).toBe(originalPrototype);
      expectSameState(array, yArray, regularArray);
    });

    test("rejects changing the bound array prototype", () => {
      const regularArray = [1, 2];
      const { array, yArray } = createBoundArray<number>(regularArray);
      const originalPrototype = Object.getPrototypeOf(array);

      expect(Reflect.setPrototypeOf(array, {})).toBe(false);
      expect(Object.getPrototypeOf(array)).toBe(originalPrototype);
      expectSameState(array, yArray, regularArray);
    });
  });

  describe("getY", () => {
    test("returns the backing Y.Array", () => {
      const regularArray = [1, 2];
      const { array, yArray } = createBoundArray<number>(regularArray);

      expectSameState(array, yArray, regularArray);
      expect(getY(array)).toBe(yArray);
    });
  });
});
