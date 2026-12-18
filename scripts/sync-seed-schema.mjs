#!/usr/bin/env node
/**
 * Überträgt das Schema der Bausteinseiten (src/lib/baustein-schema.mjs) nach seed/seed.json:
 * Bausteintypen sowie die Collections „pages“ und „leistungen“. Inhalte bleiben unverändert.
 *
 *   node scripts/sync-seed-schema.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { blockTypes, collections } from "../src/lib/baustein-schema.mjs";

const file = new URL("../seed/seed.json", import.meta.url);
const seed = JSON.parse(readFileSync(file, "utf8"));

const bySlug = new Map(blockTypes.map((b) => [b.slug, b]));
seed.blockTypes = [...(seed.blockTypes ?? []).filter((b) => !bySlug.has(b.slug)), ...blockTypes];
for (const c of collections) {
	const i = seed.collections.findIndex((x) => x.slug === c.slug);
	if (i >= 0) seed.collections[i] = c;
	else seed.collections.push(c);
}
writeFileSync(file, JSON.stringify(seed, null, 1) + "\n");
console.log(`seed/seed.json: ${blockTypes.length} Bausteintypen, Collections ${collections.map((c) => c.slug).join(", ")}`);
