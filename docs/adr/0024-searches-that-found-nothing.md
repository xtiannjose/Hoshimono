---
status: accepted
---

# Searches that found nothing

Staff want to know what shoppers look for that we do not sell, to guide stocking (roadmap section 10, "Feature ideas"). The app recorded no searches, and [ADR 0017](0017-filipino-pwa-and-funnel.md) promised that what we count about shopping carries nothing about who. The owner chose on 2026-12-17 to keep the words of an Empty Search for 90 days.

## Decision

1. **An Empty Search is counted by its words per Manila day**, in `empty_searches` (`day`, `words`, `count`): the words lowercased with spaces collapsed, at most 100 characters. No Customer, session, IP or cookie, as for the Funnel.
2. **The words are kept 90 days.** The cron tick deletes older days. The privacy page says we count the words, why, for how long, and asks shoppers not to type personal details in the search box: a shopper could still type a name or a number, so the words are personal data at worst, and 90 days covers a season of stocking decisions.
3. **The browser counts, as for the Funnel**: when a search finds nothing even with the one-typo correction, the page sends its words once as a beacon to `/api/search/empty` (30 per minute per IP). The route searches again and counts only words that still find nothing, so a beacon cannot list a Product we sell. Counting while the server renders was tried first and dropped: Next.js renders the search results more than once per request (3 times in development, 2 in a production build), so one search counted 2 or 3 times. Crawlers that run no JavaScript are not counted; a reload counts again, so "times searched" means times the page was shown.
4. **The daily report lists the 20 most searched words** over the same 7 days as the Funnel, most first, for anyone with the reports area.

## Considered options

- **Keep the words forever** for trends across seasons: rejected, the privacy page would have to say we keep them indefinitely.
- **Count only how many searches found nothing**: no privacy cost, but it cannot say what to stock.

## Consequences

- The report starts empty and fills from the day this ships.
- A search with results that are all out of stock is not an Empty Search: Stock Alerts cover those.
- Tests: the words folded and counted per Manila day with nothing about who, the most searched first in a date range, days older than 90 deleted.
