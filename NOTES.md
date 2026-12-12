# vinmatcher — working notes

Dictated notes + decisions so far (2026-10-12). Picked up at the computer 2026-12-12.

## Decisions (2026-12-12)

- Package name: **`vinmatcher`** (was `vitest-vin` in the notes below). Build: plain `tsc`.
- Vitest **5.1.2** installed; peer range `>=5.0.0`. Scaffold tests (10) pass, typecheck passes.
- Core entry point will be renamed **`getMatchFindings`** (returns `Finding[]`).
- Array comparator `[a, b]` = **exact length**, like `toMatchObject`. Use an index map
  `{ 0: a, 3: b }` to check only some positions (index maps are intended syntax).
- The scaffold below still uses `MatchError` / pre-built strings; refactor to the v2
  Finding / RichText model is the next step.

## What we're building

A Vitest plugin (TypeScript) that adds a custom matcher:

```ts
expect(subject).toVinMatch(expected)
```

- "vin" = personal branding.
- Behaves like `toMatchObject` (partial / subset matching), but with:
  - **better-to-read error messages**
  - **hints** (suggestions about what probably went wrong)
  - **extra syntax** you found yourself reaching for while testing (TODO: list it — see Open questions)

## Core function: `getMatchErrors`

```ts
getMatchErrors(subject: unknown, expected: Record<string | number, unknown>): MatchError[]
```

- Takes the subject and the thing to match against.
- `expected` is `Record<string | number, unknown>`.
- Returns a list of errors (empty list = match). The matcher is a thin wrapper: errors → `pass` + formatted message.
- Lives in `src/core/getMatchErrors.ts`. You said "a set of functions" — so it's the entry point of a small family (per-type comparers in `src/core/compare/`).

Note: `string | number` keys mean `expected` can also be an array, or a sparse "index map"
like `{ 0: 'first', 3: 'fourth' }` to check only some positions of an array. Worth confirming
that's intended — it's a nice piece of syntax if so. **(Confirmed 2026-12-12.)**

## Error message format (dictated)

One line at the top saying it didn't match + count, then one bullet per mismatch:

```
Subject did not match. Found 3 errors:
 - expected users.email to be: "@gmail.com", but it was: "@email.com"
 - expected settings[7] to be: true, but it was undefined
     hint: the array only has 6 items (last index is 5)
 - expected count to be: "7", but it was: 7
     hint: same value but different type (expected string, got number)
```

Implemented in `src/format/formatErrors.ts` (output above is real, from the scaffold).
Paths print as `users.email`, `settings[7]`.

## Hints (dictated) — built on top of the errors

- [x] Index past end of array → "the array only has 6 items (last index is 5)"
- [x] Same value, different type, e.g. `"7"` vs `7` → "type mismatch, string vs number"
- [x] Mistyped key → report at the full path, then suggest the near-miss key (dictated):
  ```
   - expected users.email to be: "@gmail.com", but it was undefined
       hint: The `users` key doesn't exist but `user` does. Did you mean `user`?
  ```
  Matches on case-insensitive equality or a small edit distance (≤1 for keys of 4 chars or fewer, ≤2 otherwise; swapped letters count as 1, so `emial`→`email` works).
  Missing nested keys are reported at each expected leaf (`users.email`), with `missingAt` recording where the path actually broke (`users`).
- [ ] More ideas (unconfirmed): case-only string diff, value found at neighbouring index

## Large JSON is truncated (dictated)

Big values are pretty-printed but only the first 3 lines are shown, followed by
"… 7 more lines below" (the rest is not shown). Implemented in
`src/helpers/truncateLines.ts`, `maxLines` option on `formatErrors` (default 3). Real output:

```
 - expected user to be: "someone", but it was: {
       "id": 1,
       "name": "x",
     … 8 more lines below
```

## Type-specific comparers (dictated, outline only)

Pattern: a comparer checks `instanceof` on the **subject** value ("if the subject is an
instance of X, I handle this comparison"), then decides how to compare based on what was
**passed in** as expected. These slot into `src/core/compare/` (the `Comparer` interface:
`test` + `compare`). Each one also needs a matching **display** helper for messages.

### Errors — `compare/error.ts`, display in `helpers/`

Applies when the subject is `instanceof Error`. Expected can be:

| Expected passed in            | Comparison                                        |
| ----------------------------- | ------------------------------------------------- |
| Error constructor (`TypeError`) | subject is an instance of that class only        |
| String                        | compared to the error's message                   |
| RegExp                        | tested against the error's message                |
| Error object                  | constructor + message (outline: confirm exact rule) |

- Leverage: Vitest's `toThrow()` already accepts class / string / RegExp / error object with
  similar rules — mirror its semantics so it feels familiar. (Check: `toThrow('x')` is
  *substring* match on message — do we want substring or exact for strings?)
- Display helper: show errors as `TypeError: message` instead of `{}` (errors JSON-stringify to `{}`).
- Note: `test` here is on the subject's type, unlike other comparers that key on the expected
  value — the `Comparer` interface needs both `actual` and `expected` in `test`.

### Dates — `closeToNow()` helper

Use case: subject is a JSON API response; `createdAt` is "around now" but not known to the ms.

```ts
expect(response).toVinMatch({ createdAt: closeToNow() })          // default buffer
expect(response).toVinMatch({ createdAt: closeToNow(1000) })      // ±1000 ms
```

- `closeToNow(bufferMs = 1000)` returns a marker object the matcher recognises; compares the
  subject date to the current time ± buffer.
- Subject may be a `Date`, an ISO string (JSON!), or a numeric timestamp — parse all three.
- Hint ideas: "off by 3h — timezone?" ; "date is in seconds, not ms?" ; "string isn't a valid date".
- Leverage: build it as a **Vitest asymmetric matcher** (`asymmetricMatch` + `$$typeof`) — then
  `getMatchErrors` already handles it, and it also works inside `toEqual`/`toHaveBeenCalledWith`.
  Vitest's `expect.closeTo` is numbers only, so no built-in for this.
- Open: is "now" captured when `closeToNow()` is called, or when the comparison runs? (Usually
  the same instant in a test; matters for slow async tests.) Probably also want `closeTo(date, ms)`.
- Where: user-facing helpers like this are likely a separate export surface (e.g. `vitest-vin/helpers`
  or `vin.closeToNow()`), distinct from internal display helpers. Decide naming.

## Principle: return objects, render last (dictated — applies everywhere)

Functions return **structured objects as often as possible, never pre-formatted strings**, so
how things are displayed can grow later (colours, HTML, plain). Only the final formatter/Styler
turns objects into text.

Example: not `"expected null, found undefined"` but something like
```ts
{ kind: 'type-mismatch', comparatorType: 'null', providedType: 'undefined' }
```
The keys *describe* the types; they aren't the raw `null` / `undefined` values. The formatter
can then show type `null` in grey and type `undefined` in blue, which is impossible once it's one string.

Consequences for the design:
- **Messages are structured.** `message?: string` on findings becomes a list of segments:
  ```ts
  type Segment =
    | { type: 'text'; text: string }
    | { type: 'path'; path: Path }
    | { type: 'value'; value: unknown; valueType: TypeName }   // printed + truncated at render time
    | { type: 'typeName'; typeName: TypeName }
    | { type: 'keyName'; key: string | number }                // e.g. `users` / `user` in did-you-mean
  type RichText = Segment[]
  ```
- **Hints are structured too.** `Hint = { id: string; text: RichText; data?: … }`, so
  "Did you mean `user`?" carries `user` as a `keyName` segment and can be styled.
- **Type descriptions are objects.** `describeType(value)` returns
  `{ name: 'null' | 'undefined' | 'string' | 'number' | 'boolean' | 'array' | 'object' | 'Date' | 'Error' | …, className?: string }`, not a string.
- **Helpers return data, not strings, where display might vary.** `truncateLines` →
  `{ shown: string[]; hiddenCount: number }`; the "… 7 more lines below" text is rendered by the Styler.
  Pure string utilities (`shortenString`) can stay string → string.
- **Finding kinds can carry the facts the message needs** (types, keys, counts) as fields, so the
  formatter builds the sentence. E.g. the array-length hint stores `{ length: 6, index: 7 }`.
- **Rendering pipeline:** `getMatchErrors → Finding[] → addHints → Finding[] → format(findings, styler) → string | HTML`.
  This is what makes the pinned output styles (plain / ansi / html) possible; the Styler maps
  segment types (`typeName:null` → grey, `typeName:undefined` → blue, `path`, `value`…) to styles.
- ⚠️ The earlier code scaffold builds strings inside hints and `formatErrors`; refactor to segments
  when coding resumes.

## Core types — Findings (dictated, outline only)

`getMatchErrors` doesn't return errors; it returns **findings**. A finding is one of several kinds.
Dictated kinds: **mismatch** and **invalid comparator**.

Vocabulary (from dictation, use consistently):
- **provided** = the actual value from the subject at that path
- **comparator** = what the test author passed in to check against (the "expected")

```ts
type Path = ReadonlyArray<string | number>

interface Hint {
  id: string              // e.g. 'did-you-mean-key', 'array-too-short', 'type-differs'
  text: RichText          // structured segments (see "Principle: return objects")
}

interface FindingBase {
  path: Path
  provided: unknown
  comparator: unknown
  providedType: TypeDescriptor     // from describeType(); objects, not strings
  message?: RichText      // optional override; otherwise the formatter derives one from the kind
  hints: Hint[]           // always an array (possibly empty) — simpler than optional
}

/** Shapes line up, values differ. "expected users.email to be X, but it was Y" */
interface MismatchFinding extends FindingBase {
  kind: 'mismatch'
  /** For missing keys: where the path actually broke (expected users.email, no `users`). */
  missingAt?: Path
}

/**
 * The comparator can't sensibly apply to the provided value: "it looks like you passed in the
 * wrong thing to check", not "these values differ".
 *  - provided is a Date, comparator is an Error object
 *  - comparator is array rules ({ 7: true } / [..]), provided is a boolean
 *    → "It looks like you're trying to compare a boolean to these array rules"
 */
interface InvalidComparatorFinding extends FindingBase {
  kind: 'invalid-comparator'
  reason: 'incompatible-type' | 'malformed'   // malformed = comparator itself is bad, e.g. closeToNow(-5)
  // providedType inherited from FindingBase (TypeDescriptor)
  comparatorType: TypeDescriptor   // what the comparator is meant for: array rules, Error, Date …
}

type Finding = MismatchFinding | InvalidComparatorFinding  // discriminated on `kind`

function getMatchErrors(subject: unknown, comparator: Record<string | number, unknown>,
                        options?: MatchOptions): Finding[]
```

Notes:
- Discriminated union on `kind`, so the formatter and hint generators `switch (finding.kind)` and
  TypeScript narrows to the right fields. Adding a kind later = add to the union.
- Missing keys are a `mismatch` with `provided: undefined` + `missingAt`, not a separate kind.
  (Revisit if hints for "missing" vs "wrong value" diverge a lot.)
- Custom/project comparers return `Finding[]` too, the same types as built-ins.
- `providedType` / `comparatorType` need a helper → `helpers/describeType.ts`
  (`null`, `array`, `Date`, class names, `Error` subclasses, asymmetric matcher names).
- Possible future kinds: `'warning'` (match passed but something looks suspicious),
  `'unsupported'` (no comparer knows this comparator).
- Naming: `getMatchErrors` returning `Finding[]` reads oddly. Consider `getMatchFindings`. Decide.
  **(Decided 2026-12-12: `getMatchFindings`.)**
- ⚠️ The earlier code scaffold (zip) uses `MatchError` / `actual` / `expected` / kinds like
  `type-mismatch`, `not-an-object`. Replace those with this `Finding` model when corator`.
  ⚠️ (text cut off in the original notes)

## Project-specific comparers (dictated, outline only)

The comparer system is **public**: users register their own comparers for their project's types.

Example from dictation: objects carrying a hidden property marking them as type `user` get
a custom comparison: "same user" means the same `id`, ignoring `email` (or vice versa).

```ts
// sketch — API name/shape undecided
registerComparer({
  name: 'user',
  test: (actual) => actual?.[USER_TYPE] === 'user',       // hidden property / symbol / instanceof
  compare: (actual, expected, ctx) =>
    actual.id === expected.id ? [] : [{ kind: 'custom', path: ctx.path, expected, actual,
                                        message: `expected user #${expected.id}, got user #${actual.id}` }],
})
```

- "Hidden property": could be a Symbol key, a non-enumerable property, or a class with `instanceof`.
  `test` should get both `actual` and `expected` (same note as the Error comparer).
- Custom comparers return `MatchError[]`, so they get our formatting, paths and hints for free,
  and can add their own message/hints.
- Probably also allow user-defined **hint generators** and **display helpers** (e.g. print a user
  as `User#42 <a@b.com>` instead of 3 lines of JSON).
- Order: user comparers run before built-ins, so a project can override e.g. Date handling.
- Registration: a global `registerComparer()` in a setup file, and/or per-call options. Decide.
- Leverage / compare with Vitest: `expect.addEqualityTesters([...])` already lets people add custom
  equality for their types, and it's used by `toEqual`/`toMatchObject`. But testers only return
  true/false/undefined, with no paths, messages or hints. Our matcher already passes those testers
  through to `this.equals` at the leaves, so existing testers keep working. Our comparers are the
  richer version. Consider whether a comparer should also be exportable as an equality tester, so the
  same rule applies in plain `toEqual`.

## 📌 Pinned: output styles (come back later)

Errors must be formattable as:
- **console colours** (terminal)
- **no colours** (plain — CI, snapshots)
- **HTML**

Stub in `src/format/styles.ts`: `OutputStyle = 'plain' | 'ansi' | 'html'` and a `Styler`
interface (path / expected / actual / hint / newline). Only `plainStyler` exists; `formatErrors`
doesn't use it yet. To decide: how the style is chosen (option, env, auto-detect), whether to
reuse Vitest's colour utils (`this.utils`), and HTML escaping.

## Helpers folder (dictated)

`src/helpers/` will hold many small helpers, e.g. shortening strings. So far:
`shortenString` (keeps start + end with `…`) and `truncateLines` (moved from format/).

## Registration via a factory function (dictated — transcript garbled, confirm)

Raw voice transcript (13:32): "It won't be done by doing `expect to send`. Expect, not. I'll have a
factory function for this that will create the net topic and that will just extend into…" (cut off).

Best reading: users won't call `expect.extend({ toVinMatch })` themselves. Instead a **factory
function** creates a configured matcher, and that result gets passed to `expect.extend`.

```ts
// sketch — names TBD
const vin = createVinMatcher({
  comparers: [userComparer],      // project-specific comparers
  hints: [myHint],
  style: 'ansi',                  // 📌 pinned output styles
  maxLines: 3,
})
expect.extend(vin.matchers)       // or vin.install(expect)
```

Why it fits the rest of the design: per-project config (comparers, hints, style, truncation)
lives in one place instead of a global registry, and different setups can create different
matchers. `setup.ts` becomes "create with defaults + extend".

Unclear from the transcript: what "Expect, not" refers to (maybe `expect.not` / `.not.toVinMatch`
needing support?), what "net topic" was (matcher? object?), and where the sentence ended.

## Unfinished thought

A dictated message cut off at "How do you…" (right after the error-format example).
Pick that question back up.

## Folder structure (draft v2 — reflects findings / objects-first / comparers)

```
vitest-vin/
  NOTES.md
  package.json                 ← vitest as peerDependency; exports ".", "./setup", "./comparators"
  tsconfig.json
  vitest.config.ts             ← setupFiles: src/setup.ts (dogfood)
  src/
    index.ts                   ← public API: getMatchErrors, register*, types
    setup.ts                   ← expect.extend({ toVinMatch }); users add to setupFiles
    vitest.d.ts                ← typing for expect(x).toVinMatch / expect.toVinMatch

    types/                     ← shared types only, no logic
      finding.ts               ← Finding union: MismatchFinding, InvalidComparatorFinding
      hint.ts                  ← Hint { id, text: RichText }
      richText.ts              ← Segment / RichText (text, path, value, typeName, keyName)
      typeDescriptor.ts        ← TypeDescriptor
      comparer.ts              ← Comparer interface (test(provided, comparator), compare)
      path.ts                  ← Path

    core/                      ← the matching engine; returns data, never strings
      getMatchErrors.ts        ← entry point → Finding[]
      walk.ts                  ← recursive walk, picks a comparer per path
      registry.ts              ← ordered comparers: user-registered first, then built-ins
      context.ts               ← MatchContext (path, equals, options)

    comparers/                 ← built-in comparers, one per type
      object.ts                ← plain objects (subset match)
      array.ts                 ← arrays + { 7: true } index maps
      asymmetric.ts            ← Vitest asymmetric matchers (expect.anything, any, …)
      error.ts                 ← Error subject vs constructor / string / RegExp / Error
      date.ts                  ← Date / ISO string / timestamp; handles closeToNow markers
      primitive.ts             ← leaves, via Vitest's this.equals
      invalid.ts               ← emits invalid-comparator findings (boolean vs array rules, …)

    comparators/               ← USER-FACING helpers used inside expected objects
      closeToNow.ts            ← closeToNow(bufferMs = 1000), built as an asymmetric matcher
      index.ts                 ← exported as "vitest-vin/comparators" (name TBD)

    hints/                     ← hint generators: Finding → Hint[] (data, not strings)
      index.ts                 ← addHints + registry (user hint generators too)
      didYouMeanKey.ts         ← users → user
      arrayTooShort.ts         ← settings[7] but only 6 items
      typeDiffers.ts           ← "7" vs 7

    format/                    ← the ONLY place that turns data into text
      formatFindings.ts        ← Finding[] → RichText (header "Found N errors" + bullets)
      messages.ts              ← per-kind sentence builders (mismatch, invalid-comparator)
      render.ts                ← RichText + Styler → string
      stylers/                 ← 📌 PINNED for later
        plain.ts
        ansi.ts
        html.ts

    helpers/                   ← many small helpers (dictated)
      describeType.ts          ← value → TypeDescriptor
      describeError.ts         ← Error → display data (name + message, not "{}")
      shortenString.ts
      truncateLines.ts         ← → { shown, hiddenCount }
      formatPath.ts            ← Path → users.email / settings[7]
      closestKey.ts            ← near-miss key + edit distance
      isPlainObject.ts

    matchers/
      toVinMatch.ts            ← glue: getMatchErrors → addHints → format → { pass, message }

    syntax/                    ← custom syntax you kept reaching for (still TBD)

  test/                        ← mirrors src/ (comparers/, hints/, format/, …)
    fixtures/
```

Reasoning:
- `types/` is separate so comparers, hints and formatters all share one model without circular imports.
- `comparers/` (internal engine pieces) vs `comparators/` (helpers test authors type, like
  `closeToNow`). The names are close, so consider renaming one (e.g. `matchers-helpers/` or `vin.*`).
- `format/` is the only folder producing strings, which enforces "return objects, render last".
- Each hint and comparer is its own file, so user-registered ones follow the same shape.

## How much is already possible with Vitest's built-in `expect.*`? (checked against vitest.dev/api/expect, 2026-10-12)

Built-in asymmetric matchers per current docs: `anything`, `any(Ctor)`, `closeTo(n, digits)`,
`arrayContaining`, `objectContaining`, `stringContaining`, `stringMatching`,
**`schemaMatching(schema)`** (Standard Schema: Zod/Valibot/ArkType), **`toBeOneOf([...])`**.
`expect.not.*` exists for arrayContaining / objectContaining / stringContaining / stringMatching /
schemaMatching / toBeOneOf. Plus `expect.extend`, `expect.addEqualityTesters`.

| Our feature | Vitest today | Verdict |
| --- | --- | --- |
| Partial object match | `toMatchObject`, `expect.objectContaining` | ✅ exists; we re-walk to get per-path findings |
| Placeholders in expected | `anything`, `any`, `stringMatching`, `closeTo`, `toBeOneOf`, `schemaMatching` | ✅ reuse; delegate via `asymmetricMatch` |
| List of every mismatch with paths ("Found 3 errors") | One message + a big diff of both objects | ❌ our core value |
| Hints (did-you-mean key, array too short, `"7"` vs `7`) | None | ❌ ours |
| Invalid-comparator findings ("you're comparing a boolean to array rules") | Just "not equal" in the diff | ❌ ours |
| Sparse array index checks `{ 7: true }` | `toMatchObject` needs same array length; `arrayContaining` ignores position | ❌ ours |
| Truncao… ⚠️ (rows cut off in the original notes) …Throw()` does string (substring) / RegExp / deep-equal, but only for thrown errors. Inside objects: `expect.any(TypeError)`, `{ message: expect.stringMatching(/x/) }` | 🟡 possible but verbose; no shorthand inside objects; errors print as `{}`-ish in diffs |
| `closeToNow()` dates | `closeTo` is numbers only; no date matcher | ❌ ours (build as asymmetric matcher) |
| Project-specific comparers | `addEqualityTesters`: true/false/undefined only | 🟡 equality yes; messages/hints/paths no |
| Colours | `this.utils` colours (ansi) | 🟡 ansi yes; plain/HTML + structured output no |
| Structured, re-renderable output | Matchers return a string `message` + `actual/expected` | ❌ ours |
| Validating shape with a schema | `schemaMatching(zodSchema)` | ✅ consider supporting schemas as comparators |

Takeaways:
- Roughly: Vitest covers **what can be matched** pretty well; it doesn't cover **how failures are
  explained**. That's the gap `toVinMatch` fills, so lean on Vitest for matching primitives and
  own the walking, findings, hints and rendering.
- New since the original notes: `toBeOneOf` and `schemaMatching` are free wins inside `toVinMatch`.
  `schemaMatching` failures will be one opaque finding; maybe later unpack schema issues into
  per-path findings (Standard Schema returns issues with paths).
- `toThrow` docs list string/RegExp/"any other value (deep equality)"; a class constructor isn't
  listed separately. Verify how `toThrow(TypeError)` behaves before mirroring it.

## What Vitest already gives us (leverage list)

Written from memory on 2026-10-12. Checked against Vitest 5.1.2 on 2026-12-12: `MatcherState`
and `ExpectationResult` are exported from `vitest` directly (no `@vitest/expect` import needed).

**Registering the matcher**
- `expect.extend({ toVinMatch })` — standard way to add a matcher. Must run in a setup file.
- Inside a matcher, `this` is the matcher state:
  - `this.isNot` — true under `expect(x).not.toVinMatch(...)`, so messages can read correctly both ways.
  - `this.equals(a, b, customTesters?)` — Vitest's own deep equality. Understands asymmetric matchers. Useful for leaf comparisons so we don't re-implement equality.
  - `this.utils` — `matcherHint`, `printReceived`, `printExpected`, `diff`, `stringify`, colors. Good building blocks for the readable messages.
  - `this.customTesters` — equality testers the user registered via `expect.addEqualityTesters`; pass them through to `this.equals`.
- Return `{ pass, message: () => string, actual, expected }`. Providing `actual`/`expected` lets Vitest (and IDE integrations) show a diff in addition to our message.
- Anything registered with `expect.extend` is ALSO available as an asymmetric matcher automatically: `expect.toVinMatch({...})` can be nested inside `toEqual`, `toHaveBeenCalledWith`, etc. Free feature. (Verified: test passes on 5.1.2.)
- Typing: augment `Assertion<T>` and `AsymmetricMatchersContaining` in `declare module 'vitest'` (done in `src/vitest.d.ts`).

**How `expect.anything()` works**
- It returns an *asymmetric matcher* object — not a value to compare, but a tiny object with an
  `asymmetricMatch(other)` method and a marker `$$typeof: Symbol.for('jest.asymmetricMatcher')`.
- For `anything`, `asymmetricMatch(other)` is basically `other !== null && other !== undefined`.
- Vitest's `equals()` checks both sides for that marker; if found, it calls `asymmetricMatch` instead of comparing structurally. That's why you can drop it anywhere inside an expected object.
- So `getMatchErrors` should: when an expected value is an asymmetric matcher, call `asymmetricMatch(actual)` and, on failure, use its `toString()` / `toAsymmetricMatcher()` for the message. Implemented in `src/core/asymmetric.ts`.

**Other built-in asymmetric matchers we get for free inside `toVinMatch`**
- `expect.any(Constructor)` — typeof/instanceof check (`expect.any(String)`, `expect.any(Date)`).
- `expect.objectContaining({...})`, `expect.arrayContaining([...])`
- `expect.stringContaining('x')`, `expect.stringMatching(/re/)`
- `expect.closeTo(n, digits)`
- `expect.not.objectContaining` / `.arrayContaining` / `.stringContaining` / `.stringMatching`

**Writing our own asymmetric matchers**
- `@vitest/expect` exports an `AsymmetricMatcher` base class. Custom syntax could be built as
  asymmetric matchers (e.g. `vin.gt(5)`), which would then work in `toEqual` etc. too, not just
  `toVinMatch`. Worth deciding: custom syntax as *asymmetric matchers* vs *special keys/strings*
  only understood by `getMatchErrors`.

**Reference behaviour to mirror**
- `toMatchObject` = `equals(actual, expected, [iterableEquality, subsetEquality])`. Our matcher is
  the same idea but walks manually so it can collect *every* mismatch with its path instead of a
  single pass/fail.

## Open questions

1. What is the custom syntax? List the patterns you kept writing in tests.
2. What do good error messages look like to you? An example of a bad Vitest message and the one you'd want.
3. What kinds of hints? (typo'd keys, type mismatch, off-by-one in arrays, case differences, …)
4. Should all errors be reported, or stop at first? (Scaffold: collect all.)
5. ~~Array semantics~~ — decided: exact length; index maps for partial checks.
6. ~~Package name~~ — `vinmatcher`, Vitest `>=5.0.0`.
7. ~~Build tool~~ — plain `tsc`.

## Next steps

- [x] `npm install`, Vitest 5.1.2, `peerDependencies` updated
- [x] `npm test` — 10 tests pass; `tsc --noEmit` passes
- [ ] Refactor to v2: `Finding` / `RichText` / `getMatchFindings`, folder structure draft v2
- [ ] Fill in custom syntax in `src/syntax/`
- [ ] Add hint generators in `src/hints/`
- [ ] No linter configured yet — decide (ESLint? Biome?) before adding one
