# Fastest Nested JSON Flattener to Dotted CSV

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/c/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/brendley224der/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/rank.svg)](https://make.fun/c/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/brendley224der/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/reward.svg)](https://make.fun/c/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

Flatten a JSON array of objects into deterministic dotted-column CSV in
pure Node.js 22 (standard library only). Least CPU time wins on
[make.fun](https://make.fun/c/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce).

`main.ts` (a one-line shim into `main.mjs`) reads the only file in
`/input` and writes `/output/<id>.out`. Nested plain objects flatten to
dotted names (`a.b.c`); arrays stay compact JSON; null/missing fields are
empty cells; columns sort by JavaScript's default string order; fields
are quoted exactly when they hold a comma, quote, LF or CR; every line
ends with one LF.

Method: one `JSON.parse`, one recursive walk recording each row as
parallel arrays of column ids (from a null-prototype map, so
`__proto__`/`constructor` keys are ordinary) and finished cell text with
quoting done once, then a single remap to sorted positions. Sparse
tables emit comma runs between present cells instead of materialising
every empty cell; dense tables reuse one cells array and join. Output
flushes in ~64 KiB pieces.
