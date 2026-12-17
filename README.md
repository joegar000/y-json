# y-json

JSON-like bindings for Yjs maps and arrays with optional MobX integration.

## Installation

```sh
npm install @joegar000/y-json yjs
```

`yjs` is a peer dependency so the application and this library operate on the
same runtime instance.

## Usage

```ts
import * as Y from "yjs";
import { bindMap, type YJSON } from "@joegar000/y-json";

type Todo = {
  title: string;
  completed: boolean;
};

const doc = new Y.Doc();
const yTodo = doc.getMap<YJSON>("todo");
const todo = bindMap<Todo>(yTodo);

todo.title = "Write documentation";
todo.completed = false;

console.log(todo.title);
console.log(yTodo.toJSON());
```

Arrays expose familiar JavaScript array operations:

```ts
import * as Y from "yjs";
import { bindArray, type YJSON } from "@joegar000/y-json";

const doc = new Y.Doc();
const items = bindArray<number>(doc.getArray<YJSON>("items"));

items.push(1, 2, 3);
items.splice(1, 1, 4);
```

Use `mobxify` when reads should participate in MobX reactions:

```sh
npm install mobx
```

```ts
import { autorun } from "mobx";
import { bindMap, type YJSON } from "@joegar000/y-json";
import { mobxify } from "@joegar000/y-json/mobx";
import * as Y from "yjs";

const doc = new Y.Doc();
const state = mobxify(
  bindMap<{ count: number }>(doc.getMap<YJSON>("state")),
);

const dispose = autorun(() => console.log(state.count));
state.count = 1;
dispose();
```

Only JSON-compatible values are accepted. Assigning values such as functions,
symbols, or `undefined` throws a `TypeError`.

## API

- `bindMap(yMap)` creates a JSON-like object backed by a `Y.Map`.
- `bindArray(yArray)` creates an array-like object backed by a `Y.Array`.
- `mobxify(value)` from `@joegar000/y-json/mobx` adds MobX observation to a bound map or
  array.
- `getY(value)` returns the backing Yjs type or throws for an unbound value.
- `getYSafe(value)` returns the backing Yjs type or `null`.

## Gotchas

Detaching a property from the source Y object:
```ts
import { bindMap } from "@joegar000/y-json";
import * as Y from "yjs";

const doc = new Y.Doc();
const student = bindMap(doc.getMap("student"));
const classes = student.classes;
// `classes` is still attached to the parent map

delete student.classes;
// now `classes` still exists, but is now detached from the parent map
```

`pop`, `shift`, and `splice` on y-json arrays will return regular native JavaScript arrays and objects for any values inside the arrays. Essentially, they return snapshots from the bound array. If the array has also been mobxified, then the snapshots are passed through mobx's `observable` function before being returned.

In order to make `sort`, `reverse`, `fill`, and `copyWithin` work with Yjs arrays, calling these methods on a `boundArray` internally deletes and then reinserts the array's entries, which can invalidate extracted objects.
```ts
import { bindArray, getY, type YJSON } from "@joegar000/y-json";
import * as Y from "yjs";

const doc = new Y.Doc();
const items = bindArray<{ name: string }>(doc.getArray<YJSON>("items"));

items.push({ name: "Ada" }, { name: "Grace" });

const firstItem = items[0];
console.log(getY(firstItem) === getY(items[0])) // true

items.reverse();
items.reverse(); // `items` array has its original order

console.log(firstItem === items[0]); // false
console.log(getY(firstItem) === getY(items[0])); // false

items[0].name = "Jane";
console.log(firstItem.name === items[0].name); // false
```

## Runtime support

The package is ESM-only and supports Node.js 22 or newer and modern bundlers.

## Development

```sh
npm test
npm run typecheck
npm run build
npm run check
```

`npm run check` also validates the contents and TypeScript resolution of the
package that would be published.

## AI Disclosure
I used AI to help me create this, especially with code reviews and writing tests, but I've made sure to review all the code myself.
