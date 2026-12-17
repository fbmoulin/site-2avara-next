import { mock } from "bun:test"
import assert from "node:assert/strict"
import { PGlite } from "@electric-sql/pglite"
import { drizzle } from "drizzle-orm/pglite"
import { generateDrizzleJson, generateMigration } from "drizzle-kit/api"
import * as schema from "../../lib/db/schema"

// Disposable in-memory PostgreSQL; synthetic rows only. Never production.
const pg = await PGlite.create()
for (const sql of await generateMigration(generateDrizzleJson({}), generateDrizzleJson(schema)))
  await pg.exec(sql)
const db = drizzle(pg, { schema })
mock.module("../../lib/db", () => ({ db }))

// Ages relative to the database clock, as created_at is filled in production.
const AGES = {
  old: "now() - interval '13 months'",
  justExpired: "now() - interval '12 months' - interval '1 day'",
  justInside: "now() - interval '12 months' + interval '1 day'",
  recent: "now() - interval '1 month'",
  fresh: "now()",
}
type Age = keyof typeof AGES
const EXPIRED: Age[] = ["old", "justExpired"]
const KEPT: Age[] = ["justInside", "recent", "fresh"]

for (const age of Object.keys(AGES) as Age[]) {
  const createdAt = AGES[age]
  await pg.exec(`
    INSERT INTO contact_messages (name, phone, email, subject, message, created_at)
      VALUES ('Pessoa Sintética ${age}', '27999999999', '${age}@example.com', 'outro', 'Mensagem fictícia.', ${createdAt});
    INSERT INTO appointments (type, with_whom, name, process_number, reason, created_at)
      VALUES ('virtual', 'juiz', '${age}', '0000000-00.0000.0.00.0000', 'Motivo fictício.', ${createdAt});
    INSERT INTO demands (process_number, demand_type, description, created_at)
      VALUES ('0000000-00.0000.0.00.0000', 'outro', '${age}', ${createdAt});
  `)
}
// News: 7 days by publication date, or by collection date when undated (same rule as /noticias).
const NEWS = [
  ["velha", "now() - interval '3 years'", "now() - interval '3 years'", false],
  ["expirou", "now() - interval '7 days' - interval '1 hour'", "now()", false],
  ["sem-data-velha", "NULL", "now() - interval '8 days'", false],
  ["quase", "now() - interval '7 days' + interval '1 hour'", "now() - interval '8 days'", true],
  ["ontem", "now() - interval '1 day'", "now()", true],
  ["sem-data-nova", "NULL", "now() - interval '1 day'", true],
] as const
for (const [tag, publishedAt, fetchedAt] of NEWS)
  await pg.exec(`
    INSERT INTO news (external_id, title, link, published_at, fetched_at)
      VALUES ('${tag}', 'Notícia fictícia ${tag}', 'https://www.tjes.jus.br/${tag}/', ${publishedAt}, ${fetchedAt});
  `)
const NEWS_KEPT = NEWS.filter(([, , , kept]) => kept).map(([tag]) => tag)
// Articles are outside the retention scope and keep their old rows.
await pg.exec(`
  INSERT INTO articles (title, slug, content, created_at)
    VALUES ('Artigo antigo', 'artigo-antigo', 'Conteúdo fictício.', now() - interval '3 years');
`)

process.env.CRON_SECRET = "disposable-local-test-only"
console.info = () => {}
const { GET } = await import("../../app/api/retention/route")
const { NextRequest } = await import("next/server")
const request = () =>
  new NextRequest("http://localhost/api/retention", {
    headers: { authorization: "Bearer disposable-local-test-only" },
  })

const first = await GET(request())
assert.equal(first.status, 200)
assert.deepEqual(await first.json(), {
  retentionMonths: 12,
  newsRetentionDays: 7,
  deleted: {
    contactMessages: EXPIRED.length,
    appointments: EXPIRED.length,
    demands: EXPIRED.length,
    news: NEWS.length - NEWS_KEPT.length,
  },
})

const remaining = async (query: string) =>
  (await pg.query<{ tag: string }>(query)).rows.map((row) => row.tag).sort()
const kept = [...KEPT].sort()
assert.deepEqual(await remaining("SELECT split_part(email, '@', 1) AS tag FROM contact_messages"), kept)
assert.deepEqual(await remaining("SELECT name AS tag FROM appointments"), kept)
assert.deepEqual(await remaining("SELECT description AS tag FROM demands"), kept)
assert.deepEqual(await remaining("SELECT external_id AS tag FROM news"), [...NEWS_KEPT].sort())
assert.equal((await pg.query("SELECT 1 FROM articles")).rows.length, 1)

const second = await GET(request())
assert.equal(second.status, 200)
assert.deepEqual((await second.json()).deleted, {
  contactMessages: 0,
  appointments: 0,
  demands: 0,
  news: 0,
})

await pg.close()
console.log("verified: only rows older than 12 months were deleted, in all three tables")
console.log("verified: only news older than 7 days were deleted")
