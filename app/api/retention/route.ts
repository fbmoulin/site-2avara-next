import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"
import { rejectUnauthorizedCron } from "@/lib/cron-auth"
import { NEWS_RETENTION_DAYS, purgeExpiredRecords, RETENTION_MONTHS } from "@/lib/retention"

/**
 * Daily Vercel cron (vercel.json): deletes personal data older than the retention period and TJES
 * news older than NEWS_RETENTION_DAYS.
 */
export async function GET(request: NextRequest) {
  const rejected = rejectUnauthorizedCron(request, "retention_cron_misconfigured")
  if (rejected) return rejected

  const startedAt = Date.now()
  try {
    const deleted = await purgeExpiredRecords()
    console.info(
      JSON.stringify({
        event: "data_retention",
        retentionMonths: RETENTION_MONTHS,
        newsRetentionDays: NEWS_RETENTION_DAYS,
        deleted,
        durationMs: Date.now() - startedAt,
      }),
    )
    return NextResponse.json({
      retentionMonths: RETENTION_MONTHS,
      newsRetentionDays: NEWS_RETENTION_DAYS,
      deleted,
    })
  } catch (error) {
    // Only the error name: driver messages can carry SQL text and parameters.
    const name = error instanceof Error ? error.name : "UnknownError"
    console.error(
      JSON.stringify({
        event: "data_retention",
        retentionMonths: RETENTION_MONTHS,
        newsRetentionDays: NEWS_RETENTION_DAYS,
        failure: "database",
        error: name,
        durationMs: Date.now() - startedAt,
      }),
    )
    return NextResponse.json({ error: name }, { status: 500 })
  }
}
