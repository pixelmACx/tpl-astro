#!/usr/bin/env node
/**
 * Wendet seed/seed.json (inkl. Inhalte) direkt auf die Live-D1-Datenbank an –
 * ohne den Worker. Gedacht für den Fall, dass der Einrichtungsassistent im
 * Workers-Free-Plan am CPU-Limit scheitert.
 *
 * Vorhandene Einträge werden übersprungen (onConflict: "skip"), das Skript
 * kann also gefahrlos mehrfach laufen. Danach im Admin unter /_emdash/admin/setup
 * auf „Fortfahren“ klicken: der Assistent findet dann alles vor und schließt ab.
 *
 * Live (Cloudflare-API, Token mit D1 Edit):
 *   CLOUDFLARE_API_TOKEN=… node scripts/seed-d1-remote.mjs --account-id <id>
 * Bestehende Einträge überschreiben (z. B. für seed/bausteine.json): --on-conflict update
 * Leere Datenbank (z. B. neue Vorschau-DB): --migrate legt vorher die EmDash-Tabellen an.
 *   Nicht gegen die Live-DB verwenden: dort migriert der Worker selbst.
 * Test gegen eine lokale SQLite-Datei:
 *   node scripts/seed-d1-remote.mjs --sqlite pfad/zur/kopie.db
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseArgs } from "node:util";
import { Kysely, SqliteAdapter, SqliteQueryCompiler, sql } from "kysely";
import { applySeed, validateSeed } from "emdash";
import { runMigrations } from "emdash/db";

const { values: args } = parseArgs({
	options: {
		"account-id": { type: "string" },
		"database-id": { type: "string" },
		sqlite: { type: "string" },
		seed: { type: "string", default: "seed/seed.json" },
		"on-conflict": { type: "string", default: "skip" },
		migrate: { type: "boolean", default: false },
	},
});

// ---------- Ausführung einer SQL-Anweisung: lokal (node:sqlite) oder D1-REST ----------

async function sqliteRunner(file) {
	const { DatabaseSync } = await import("node:sqlite");
	const db = new DatabaseSync(file);
	return async (sql, params) => {
		const stmt = db.prepare(sql);
		const p = params.map((v) => (typeof v === "boolean" ? Number(v) : v));
		if (stmt.columns().length > 0) return { rows: stmt.all(...p), changes: 0, lastRowId: null };
		const r = stmt.run(...p);
		return { rows: [], changes: Number(r.changes), lastRowId: Number(r.lastInsertRowid) };
	};
}

function d1RestRunner(accountId, databaseId, token) {
	const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`;
	let count = 0;
	return async (sql, params) => {
		const body = JSON.stringify({ sql, params: params.map((v) => (typeof v === "boolean" ? Number(v) : v)) });
		for (let attempt = 1; ; attempt++) {
			const res = await fetch(url, {
				method: "POST",
				headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
				body,
			});
			const json = await res.json().catch(() => null);
			const isRead = /^\s*(select|with|pragma|explain)\b/i.test(sql);
			if (res.status >= 500 && isRead && attempt < 4) continue; // nur Lesezugriffe wiederholen
			if (!json?.success) {
				const msg = json?.errors?.map((e) => e.message).join("; ") || `HTTP ${res.status}`;
				throw new Error(`D1-Fehler: ${msg}\nSQL: ${sql.slice(0, 300)}`);
			}
			const r = json.result[0];
			if (++count % 50 === 0) process.stdout.write(`  … ${count} Abfragen\n`);
			return { rows: r.results ?? [], changes: r.meta?.changes ?? 0, lastRowId: r.meta?.last_row_id ?? null };
		}
	};
}

// ---------- Introspector wie in @emdash-cms/cloudflare (D1 verbietet den Cross-Join
// "FROM sqlite_master, pragma_table_info(name)" des Kysely-Standards) ----------

class D1Introspector {
	constructor(db) {
		this.db = db;
	}
	async getSchemas() {
		return [];
	}
	async getMetadata(options) {
		return { tables: await this.getTables(options) };
	}
	async getTables(options = {}) {
		let q = this.db
			.selectFrom("sqlite_master")
			.where("type", "in", ["table", "view"])
			.where("name", "not like", "sqlite_%")
			.where("name", "not like", "_cf_%")
			.select(["name", "type"])
			.orderBy("name");
		if (!options.withInternalKyselyTables) {
			q = q.where("name", "!=", "kysely_migration").where("name", "!=", "kysely_migration_lock");
		}
		const tables = await q.execute();
		const result = [];
		for (const t of tables) {
			const cols = await sql`SELECT * FROM pragma_table_info('${sql.raw(t.name.replaceAll("'", "''"))}')`.execute(this.db);
			result.push({
				name: t.name,
				isView: t.type === "view",
				isForeign: false,
				columns: cols.rows.map((c) => ({
					name: c.name,
					dataType: c.type,
					isNullable: !c.notnull,
					isAutoIncrementing: false,
					hasDefaultValue: c.dflt_value != null,
				})),
			});
		}
		return result;
	}
}

// ---------- Minimaler Kysely-Dialekt um den Runner (ohne Transaktionen, wie D1) ----------

class RunnerDialect {
	constructor(run) {
		this.run = run;
	}
	createAdapter() {
		return new SqliteAdapter();
	}
	createQueryCompiler() {
		return new SqliteQueryCompiler();
	}
	createIntrospector(db) {
		return new D1Introspector(db);
	}
	createDriver() {
		const run = this.run;
		const connection = {
			async executeQuery(q) {
				const r = await run(q.sql, q.parameters);
				return {
					rows: r.rows,
					numAffectedRows: BigInt(r.changes),
					insertId: r.lastRowId == null ? undefined : BigInt(r.lastRowId),
				};
			},
			async *streamQuery() {
				throw new Error("streaming not supported");
			},
		};
		const unsupported = async () => {
			throw new Error("Transactions are not supported yet.");
		};
		return {
			init: async () => {},
			acquireConnection: async () => connection,
			releaseConnection: async () => {},
			beginTransaction: unsupported,
			commitTransaction: unsupported,
			rollbackTransaction: unsupported,
			destroy: async () => {},
		};
	}
}

// ---------- Ablauf ----------

let run;
if (args.sqlite) {
	run = await sqliteRunner(args.sqlite);
	console.log(`Ziel: lokale SQLite-Datei ${args.sqlite}`);
} else {
	const token = process.env.CLOUDFLARE_API_TOKEN;
	if (!token) throw new Error("CLOUDFLARE_API_TOKEN fehlt.");
	if (!args["account-id"]) throw new Error("--account-id fehlt.");
	let databaseId = args["database-id"];
	if (!databaseId) {
		const cfg = readFileSync("wrangler.jsonc", "utf8");
		databaseId = cfg.match(/"database_id"\s*:\s*"([0-9a-f-]{36})"/i)?.[1];
		if (!databaseId) throw new Error("database_id nicht in wrangler.jsonc gefunden – bitte --database-id angeben.");
	}
	run = d1RestRunner(args["account-id"], databaseId, token);
	console.log(`Ziel: D1 ${args["account-id"]}/${databaseId}`);
}

const seedPath = resolve(args.seed);
const seed = JSON.parse(readFileSync(seedPath, "utf8"));
const validation = validateSeed(seed);
if (!validation.valid) throw new Error(`Seed ungültig: ${validation.errors.join(", ")}`);

const db = new Kysely({ dialect: new RunnerDialect(run) });
if (args.migrate) {
	console.log("Migrationen ausführen …");
	const { applied } = await runMigrations(db);
	console.log(`  ${applied.length} Migrationen angewendet.`);
}
const result = await applySeed(db, seed, {
	includeContent: true,
	onConflict: args["on-conflict"],
	mediaBasePath: dirname(seedPath),
});
console.log("Fertig. Inhalte:", JSON.stringify(result.content));
