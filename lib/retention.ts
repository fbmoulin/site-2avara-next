import { lt, sql } from "drizzle-orm"
import { db } from "./db"
import { appointments, contactMessages, demands, news } from "./db/schema"
import { NEWS_MAX_AGE_DAYS } from "./news-pagination"

/** Retention period for personal data received by the portal (SPEC-PORTAL-001, Q-1 / R3.6). */
export const RETENTION_MONTHS = 12

/** TJES news are kept for the same 7 days the public listing shows (decision of 17/12/2026). */
export const NEWS_RETENTION_DAYS = NEWS_MAX_AGE_DAYS

export interface RetentionCounts {
  contactMessages: number
  appointments: number
  demands: number
  news: number
}

/**
 * Cutoff evaluated by the database clock. `created_at` is `timestamp` without time zone and is
 * filled by `now()` in the session time zone, so comparing with `now()` in the same session keeps
 * both sides consistent regardless of the server's zone.
 */
const cutoff = sql`now() - ${sql.raw(`interval '${RETENTION_MONTHS} months'`)}`

/**
 * News age, as the public listing counts it: publication date, or collection date when the feed
 * gave none. A fixed constant, not user input, written into the SQL as the interval literal.
 */
const newsAge = sql`coalesce(${news.publishedAt}, ${news.fetchedAt})`
const newsCutoff = sql`now() - ${sql.raw(`interval '${NEWS_RETENTION_DAYS} days'`)}`

/**
 * Deletes contacts, appointments and demands created before the retention cutoff, and news older
 * than NEWS_RETENTION_DAYS, in a single transaction, and returns how many rows left each table.
 * Never returns row contents.
 */
export async function purgeExpiredRecords(): Promise<RetentionCounts> {
  return db.transaction(async (tx) => {
    const deletedContacts = await tx
      .delete(contactMessages)
      .where(lt(contactMessages.createdAt, cutoff))
      .returning({ id: contactMessages.id })
    const deletedAppointments = await tx
      .delete(appointments)
      .where(lt(appointments.createdAt, cutoff))
      .returning({ id: appointments.id })
    const deletedDemands = await tx
      .delete(demands)
      .where(lt(demands.createdAt, cutoff))
      .returning({ id: demands.id })
    const deletedNews = await tx
      .delete(news)
      .where(lt(newsAge, newsCutoff))
      .returning({ id: news.id })
    return {
      contactMessages: deletedContacts.length,
      appointments: deletedAppointments.length,
      demands: deletedDemands.length,
      news: deletedNews.length,
    }
  })
}
