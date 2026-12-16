// Rendert Bausteine mit src/lib/blocks.mjs (für build-cms-pages.py: Abgleich mit dem Original)
// Aufruf: node scripts/verify-blocks.mjs <in.json> <out.json>
import { readFileSync, writeFileSync } from "node:fs";
import { renderBlock } from "../src/lib/blocks.mjs";
const [, , inFile, outFile] = process.argv;
const items = JSON.parse(readFileSync(inFile, "utf8"));
writeFileSync(outFile, JSON.stringify(items.map((it) => ({ id: it.id, html: renderBlock(it.block) }))));
