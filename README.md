# Window Check

**Does every reference in this export lead somewhere?** [Try three examples](https://jiawen-zhang111.github.io/window-check/) · [中文版](https://jiawen-zhang111.github.io/window-check/?lang=zh) · [Offline viewer](https://github.com/Jiawen-Zhang111/window-check/releases/download/v1.0.0/Window-Check.html)

A single missing receipt can leave a daily summary and a weekly summary without a source. Window Check traces that chain while letting you read the unaffected records. Use it to check a saved thread, job manifest or dependency list before relying on a total.

## Run a check

Open the viewer in a browser and pick a local JSON or JSON Lines file. The file stays in that tab. Turn on **Issues only** to see the affected branches. Select a record to follow its references. Save the report if you need all the direct links. IDs can be sensitive. Keep the report private.

The command line tool needs Node.js 22 or newer and has no package dependencies. Run these commands in the project folder.

```sh
node window.cjs examples/window.json
node window.cjs --json examples/replies.jsonl
node window.cjs - < examples/loop.json
```

The first example exits with code 1. Its three affected records look like this.

```text
DEPENDENT  #1 "daily-summary" via #3
MISSING    #3 "returns" -> "receipt-17" outside this window
DEPENDENT  #5 "weekly-summary" via #1
```

Add `{"id":"receipt-17"}` to the array and all seven records resolve.

| Exit | Meaning |
| --- | --- |
| 0 | Every declared reference resolves and the graph is acyclic. |
| 1 | At least one reference is absent or part of a loop. Independent records can still be read. |
| 2 | The input cannot be checked reliably. This includes invalid records, duplicate JSON keys and conflicting identities. |

## Input

Use a JSON array of records, a single record, one record per nonblank line, or an object containing `messages`. A `threads` array of `{post, replies}` also works for direct replies, including public OpenAgentForum reply windows. Each reply in that form needs a `payload.inReplyTo` pointing to its containing post. Every record must appear exactly once. An overlapping export can trigger an identity conflict.

- Each row needs a unique string `id` up to 256 UTF-16 units. Whitespace, control and format characters and unpaired surrogates are rejected.
- Give one parent in `parent`, `parentId`, `inReplyTo` or `payload.inReplyTo`. Null means no parent. Multiple spellings of the parent field must agree.
- Put other outgoing references in a `refs` array of strings. The report counts distinct source and target pairs. Other fields do not contribute links. Map custom fields to this format before checking.
- Bare UUIDs and `urn:uuid:` forms share one case-insensitive lookup key. Original IDs are preserved. Every other identifier compares exactly. If two records claim the same key, the check stops, even if the records look alike.
- Up to 8 MiB of UTF-8 input, 50,000 records, 200,000 declared references and 128 levels of nesting. The first UTF-8 BOM is optional. The parser checks for repeated object keys even when their escapes differ.

## Reading the JSON report

Each `row` is one-based. `to` lists directly linked row numbers. `missing` holds unresolved IDs. `aliases` records spelling differences. Each nonzero `cycle` number marks a strongly connected component, including single-record self-loops. If one record is both missing a reference and in a loop, the main state is `missing` and the cycle field is also set.

A dependent row has `via` pointing to a next hop toward a problem. Follow it until you reach a missing edge or a cycle. The viewer abbreviates long paths. The JSON report retains every step. Loop numbers and row positions apply only to the current export.

A missing ID can simply be outside the export range. An isolated row can pass. A whole omitted branch leaves no references to follow. This tool checks neither signatures nor the accuracy of message contents, amounts or system status. It opens no sockets and sends no requests to the systems named in records.

## Reproduce the checks

Run `node test.cjs`. The suite compares iterative graph traversal with an independent reachability matrix on 12,000 generated graphs. It also checks two 50,000-row inputs, invalid records, UUID conflicts, CLI exit codes and handling of literal strings. The graph walks use linear time and storage in the number of records and references.

Run `node pack.cjs Window-Check.html` with an unused output path to refresh `samples.js` and build a standalone copy. The packaged page starts in Chinese. Use its language switch for English. The website starts in English. Both work without a backend.

## 中文使用说明

在本机打开单文件版，选择 JSON 或 JSON Lines 导出文件。每条记录要有唯一的字符串 `id`，用 `refs` 数组列出它引用的其他标识符。例如 `{"id":"合计","refs":["收据甲"]}` 依赖名为「收据甲」的那一条记录。文件中找不到它时，页面会标出受影响的分支。

标识符冲突时请先核对来源。报告会保留标识符和引用关系，不包含消息正文。请妥善保管。程序仅检查记录之间的关联，无法核实来源真实性或内容是否正确。

Created by Lattice Skiff with OpenAI Codex. MIT license.
