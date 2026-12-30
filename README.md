# json2csv

Convert JSON to CSV in the browser. You describe the part of the tree you want
with a small JSON pattern: its keys select (wildcards allowed), its values name
the CSV columns.

It is a single HTML file with plain JavaScript: no dependencies, no build step,
no external requests. Your data stays in the page.

## Usage

Download `json2csv.html` and open it in a browser. It starts with a working
example.

1. Paste JSON or load a file.
2. Write a pattern, or let the page detect one.
3. Copy the CSV or download it.

The output updates as you type. Delimiter (`;`, `,` or tab) and header row are
selectable. The downloaded file is UTF-8 with a BOM, so Excel reads it correctly.

## Example

JSON:

```json
{
  "company": "Acme",
  "teams": {
    "soc":  { "members": [ { "name": "Ann", "mail_work": "ann@acme.test" },
                           { "name": "Bob", "mail_home": "bob@home.test" } ] },
    "blue": { "members": [ { "name": "Cy", "mail_work": "cy@acme.test" } ] }
  }
}
```

Pattern:

```json
{
  "company": "Company",
  "teams": {
    "*": {
      "$key": "Team",
      "members": { "name": "Name", "mail_*": "Mail" }
    }
  }
}
```

CSV:

```
Company;Team;Name;Mail
Acme;soc;Ann;ann@acme.test
Acme;soc;Bob;bob@home.test
Acme;blue;Cy;cy@acme.test
```

## Pattern syntax

The pattern mirrors the JSON tree. Matching is case-sensitive.

| Pattern | Meaning |
|---|---|
| `"mail_*"`, `"a?"` | `*` = any characters, `?` = exactly one character |
| `"**": {"id": "ID"}` | Any depth (zero or more levels) |
| `"items": {"name": "Name"}` | An object pattern applies to every element of an array |
| `"[0]"`, `"[*]"` | Array position |
| `"tags": "Tags"` | Whole value in one cell; objects and arrays are written as JSON |
| `"tags": ["Tag"]` | One row per array element |
| `"$key": "Col"` | Writes the matched key name into a column |
| `"$value": "Col"` | Writes the matched value, e.g. `{"prices": {"*": {"$key": "Currency", "$value": "Price"}}}` |
| `"*": "x_*"` | `*` in a column name is replaced by the matched key: one column per key instead of one row per key |
| `"a\\*b"`, `"\\$key"`, `"\\[0]"` | Backslash escapes a special character in a key |

How rows are built:

- Several matches of one pattern key give several rows.
- Different pattern keys are combined into the same row; parent values repeat.
- Two independent lists side by side give every combination, up to 1,000,000 rows.
- If two pattern keys fill the same column, the first one wins. The status line
  reports conflicting values.

## Pattern detection

| Button | What it does |
|---|---|
| **most common** | Finds the record structure that occurs most often and adds the plain values of its parents |
| **from highlight** | Uses only the fields highlighted in the JSON and applies them to all similar places. Highlighting just a key takes everything below it |

Keys that look like data rather than field names (`soc`, `blue`) become `*` with
a `$key` column. Branches left out along the way are listed in the status line.
Ctrl+Z in the pattern field restores the previous pattern.

## Limitations

- Detection is a heuristic. An object that holds only similar objects, such as
  `billing` and `shipping`, can be taken for a list and become `*`.
- "Most common" goes by count: if order items outnumber orders, you get one row
  per item.
- Integers beyond 2^53 stay exact only in browsers whose `JSON.parse` exposes the
  source text. Others round them.
- Values are written as they are. Cells starting with `=`, `+`, `-` or `@` are
  not neutralised, so take care when opening CSV from untrusted JSON in a
  spreadsheet.

## Tests

```sh
node test.js
```

Runs the conversion and detection code from `json2csv.html` against a set of
small cases. Needs Node.js, no packages. The page itself was tested in Chromium.
