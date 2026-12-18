# Version B — single-file build

`index.html` and `tungsten-write.html` in this folder are the complete Tungsten Write app in one HTML file (under the 500 KB budget).
They have no external requests and run from `file://`, offline, or any static host.

Regenerate them from the repository root:

```bash
node scripts/build.mjs
```

The source of truth is `version-a/`. Do not edit the generated files by hand.
