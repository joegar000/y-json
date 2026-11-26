import * as Y from "yjs";

import { bindArray, bindMap, getY, type JSON, type YJSON } from "../index.ts";

function sync(source: Y.Doc, target: Y.Doc) {
  Y.applyUpdate(target, Y.encodeStateAsUpdate(source));
}

describe("Yjs collaboration", () => {
  test("reflects remote map updates and nested values", () => {
    type Value = {
      name: string;
      profile: { active: boolean };
    };
    const sourceDoc = new Y.Doc();
    const sourceYMap = sourceDoc.getMap<YJSON>("root");
    const sourceMap = bindMap<Value>(sourceYMap);

    const targetDoc = new Y.Doc();
    const targetYMap = targetDoc.getMap<YJSON>("root");
    const targetMap = bindMap<Value>(targetYMap);

    expect(targetMap).toEqual(sourceMap);

    sourceYMap.set("name", "Ada");
    sourceYMap.set("obsolete", true);

    expect(targetMap).toEqual({});
    expect(sourceMap).toEqual({ name: "Ada", obsolete: true });
    sync(sourceDoc, targetDoc);
    expect(targetMap).toEqual(sourceMap);
    expect(targetMap).toEqual({ name: "Ada", obsolete: true });

    sourceMap.name = "Grace";
    sourceMap.profile = { active: true };
    sourceYMap.delete("obsolete");

    expect(targetMap).toEqual({ name: "Ada", obsolete: true });
    expect(sourceMap).toEqual({ name: "Grace", profile: { active: true } });
    sync(sourceDoc, targetDoc);
    expect(targetMap).toEqual(sourceMap);
    expect(targetMap).toEqual({ name: "Grace", profile: { active: true } });
    expect(getY(targetMap.profile)).toBe(targetYMap.get("profile"));
  });

  test("reflects remote array insertions, replacements, and deletions", () => {
    const sourceDoc = new Y.Doc();
    const targetDoc = new Y.Doc();
    const sourceYArray = sourceDoc.getArray<YJSON>("root");
    const targetYArray = targetDoc.getArray<YJSON>("root");
    const sourceArray = bindArray<JSON>(sourceYArray);
    const targetArray = bindArray<JSON>(targetYArray);

    sourceArray[0] = [1, 2, 3];

    expect(sourceArray).toEqual([[1, 2, 3]]);
    expect(targetArray).toEqual([]);
    sync(sourceDoc, targetDoc);
    expect(sourceArray).toEqual([[1, 2, 3]]);
    expect(targetArray).toEqual([[1, 2, 3]]);
    expect(getY(targetArray[0] as JSON[])).toBe(targetYArray.get(0));

    sourceArray.push("replace me", 4);
    sourceArray[1] = "two";

    expect(sourceArray).toEqual([[1, 2, 3], "two", 4]);
    expect(targetArray).toEqual([[1, 2, 3]]);
    sync(sourceDoc, targetDoc);
    expect(sourceArray).toEqual([[1, 2, 3], "two", 4]);
    expect(targetArray).toEqual([[1, 2, 3], "two", 4]);

    sourceArray.splice(1, 1);
    sourceArray.pop();

    expect(sourceArray).toEqual([[1, 2, 3]]);
    expect(targetArray).toEqual([[1, 2, 3], "two", 4]);
    sync(sourceDoc, targetDoc);
    expect(sourceArray).toEqual([[1, 2, 3]]);
    expect(targetArray).toEqual([[1, 2, 3]]);
  });
});
