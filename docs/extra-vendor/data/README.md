# PhucKit data / business / QR module

This module registers **38 real tools**: 28 spreadsheet/data operations, 7 QR operations, and 3 document generators. All parsing, transforms, QR generation and document creation execute in the browser. The bank selector reads the packaged snapshot below, not a remote API. There is no analytics, account lookup, document upload or runtime CDN dependency in these modules.

## Pinned dependencies

| File | Version | Upstream | License |
| --- | --- | --- | --- |
| `jszip.min.js` | JSZip 3.10.1 | <https://registry.npmjs.org/jszip/-/jszip-3.10.1.tgz> | MIT or GPLv3; full upstream license in `LICENSE-jszip.md` |
| `qrcode.mjs`, `qrcode_UTF8.mjs` | qrcode-generator 2.0.4 | <https://registry.npmjs.org/qrcode-generator/-/qrcode-generator-2.0.4.tgz> | MIT, `LICENSE-qrcode.txt` |
| `jsQR.js` | jsQR 1.4.0 | <https://registry.npmjs.org/jsqr/-/jsqr-1.4.0.tgz> | Apache-2.0, `LICENSE-jsqr.txt` |
| `banks.json` | Public bank/BIN snapshot, 2026-12-07 | <https://api.vietqr.io/v2/banks> | Public service response; bank names/BINs used for selector, no logos loaded |

QR generator primary documentation: <https://github.com/kazuhikoarase/qrcode-generator>. License copied from <https://raw.githubusercontent.com/kazuhikoarase/qrcode-generator/master/LICENSE>. The UTF-8 helper is retained from the pinned package; the application uses a `TextEncoder` byte adapter explicitly.

SHA-256:

```text
acc7e41455a80765b5fd9c7ee1b8078a6d160bbbca455aeae854de65c947d59e  jszip.min.js
ea91d7118a5395289170da848b7c6758b996163bfbccf312591ab65a4911b7c0  qrcode.mjs
b06a0931c600eb94557c7949af2b0addfbd7fb56928b27859edec50f26919560  qrcode_UTF8.mjs
bc40c8a15196236b2314db0856f72ca0b49980cd5413b8c852a7349f5fee0859  jsQR.js
7f905bc2da19a8848bd805646e74c64fee8531314f68ce2476fcccb977dd6596  banks.json
```

## Spreadsheet behavior and limits

- Input: `.xlsx`, UTF-8/UTF-16 `.csv`, `.tsv`, `.txt`, and JSON arrays of objects or arrays. Legacy `.xls`, encrypted workbooks, XLSM, embedded images and charts are not supported.
- XLSX is parsed as OOXML using JSZip and the browser's XML parser. Shared strings, inline strings, rich string runs, booleans, cached formula results, zero-padding formats such as `00000000`, and common Excel date formats are read. Formula expressions, macros and external workbook links are never executed.
- Dates with recognized formats are normalized to ISO text. Time-only, advanced/custom numeric display formats and original cell styling are not reproduced. An Excel numeric cell that already lost precision cannot be reconstructed; use text cells for long IDs.
- All cell values and output JSON fields remain strings. XLSX output uses genuine zipped OOXML with explicit string cells, preserving leading zeros, long IDs, tabs and line breaks. Formulas are exported as literal text. Workbook styling/formulas are not preserved.
- CSV output has a UTF-8 BOM and quotes all fields. Potential formula prefixes are protected with an apostrophe, so use XLSX when exact string preservation is important.
- JSON integer tokens outside JavaScript's safe range are rejected with instructions to quote long identifiers, including exponent and decimal representations of unsafe integers.
- Limits: 12 files per selection, 30 MB per file, 50 MB total, 30 sheets per input workbook, 20,000 data rows, 200 columns, 400,000 total input cells, 70 MB reported uncompressed ZIP contents, and 25 MB XML text per part. Headerless tables have a maximum of 20,000 rows. CSV paste is capped at 10 MB. ZIP splitting supports at most 100 output files.
- Preview pages contain 100 rows. The editor allows changing each cell and adding rows; exports include the whole table. This is a data editor, not a formula spreadsheet engine.
- Compare uses a user-selected key from each table, preserves all original rows in order, appends only previously absent nonempty keys, and provides separate sheets for added rows, duplicates, original rows absent from the comparison, and empty incoming keys. It does not infer identity from names. Original duplicate/empty-key rows remain unchanged.
- Numeric operations expose Vietnamese (`1.234,56`) and decimal-point (`1,234.56`) conventions. XLSX/JSON inputs default to decimal point; CSV and the sample default to Vietnamese. Statistics use browser floating-point arithmetic. Business document calculations use BigInt integer dong arithmetic with explicit rounding.
- Some third-party readers do not decode OOXML underscore escape sequences in inline strings; our XLSX reader handles them. Leading-zero identifiers, long IDs, multiline text and literal formula cells were independently opened with openpyxl.

## VietQR payload

Offline EMV/NAPAS account transfer payload uses service `QRIBFTTA`, GUID `A000000727`, currency `704`, country `VN`, optional amount/additional reference and CRC-16/CCITT-FALSE. No transfer or account ownership validation takes place. Account holder name is a local caption only, not a payload field.

The implementation is checked against the exact public sample from the service provider's primary documentation:

<https://www.vietqr.io/danh-sach-api/link-tao-ma-nhanh/api-tao-ma-qr>

```text
BIN: 970415
Account: 113366668888
Amount: 79000
Description: Ung Ho Quy Vac Xin
Payload:
00020101021238560010A0000007270126000697041501121133666688880208QRIBFTTA53037045405790005802VN62220818Ung Ho Quy Vac Xin63043ACF
```

The generator uses bank BINs of six digits, numeric account IDs of 6–19 digits, optional positive integer VND amount up to 13 digits, and an optional 25-character ASCII alphanumeric/space reference. The UI requires users to check the recipient in their bank app. No legal or settlement guarantee is claimed.

## Internal documents

`biz-invoice` is labeled **Phiếu tính tiền nội bộ**, `biz-quote` produces **Báo giá**, and `biz-receipt` produces **Phiếu thu nội bộ**. They generate actual DOCX packages, printable HTML and a browser print dialog (including the browser's Save PDF option). They do not claim to be legal electronic invoices, registered tax forms or bank receipts. Tax/discount rates come from the user; no regulatory rates are assumed. Quantities allow three decimal places, VND prices are integers, and each line/discount/tax amount rounds to the nearest dong.

## Verification performed

- 47 focused JavaScript checks passed: quoted CSV/newlines/UTF-8, invalid CSV, formula protection, JSON union/safe IDs, headers, original-list preservation, comparison partitions, leading zeros, deduplication, optional accent removal, numeric conventions, statistics/pivot, stable sort, filtering, split/join/fill/replace/select/transpose/empty cleanup/numbering, escaped chart/Markdown output, business arithmetic and validation, XLSX roundtrip/cached formula/shared strings/date handling, DOCX package structure, known VietQR payload and standard CRC vector.
- QR matrices for an ASCII URL, Vietnamese text and the official VietQR vector were rendered into pixel buffers and decoded by independently packaged jsQR; all three recovered the exact original strings.
- Independent openpyxl validation passed for actual XLSX package structure, multiple sheets, leading-zero/long IDs, newlines/tabs and formula-like strings stored as text.
- Independent python-docx validation initially exposed a missing table grid. It was corrected, then the generated quote table, rows, Vietnamese text and total passed; a separate receipt also preserved its multiline reason and exact VND amount.
- Final regression checks passed for the three-sheet Excel fixture, baseline reconciliation, zero-formatted numeric IDs, cached formulas, input dimension limits, reported expanded-ZIP limit, unsafe JSON exponent/decimal numbers and VietQR positive amount validation.
- The six ES modules import successfully. Browser integration testing is performed by the parent application task.

Integration fixture: `/workspace/shared/phuckit-excel-input.xlsx`. Sheets `Gốc` and `Bổ sung` should yield **1 added, 2 duplicates, 2 missing, 1 empty key**. Sheet `Kiểm tra ô` verifies `00000123`, cached formula result `2`, newline/Tab content and a nonexecuting formula-like string.
