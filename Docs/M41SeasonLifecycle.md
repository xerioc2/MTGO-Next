# M4.1 season lifecycle

Each league retains independent, ordered seasons. A successor starts from the latest archived season only. The shared mutation lock, expected revisions, durable receipts and atomic registry save prevent duplicate closure/rollover from creating extra seasons or awards. Exact completed duplicate commands return their recorded outcome; uncertain operations are not replayed.

| State | Meaning | Allowed progression |
|---|---|---|
| Planned | Registration/start dates are in the future | Scheduled registration, or reasoned/confirmed **Open registration now** |
| Registration | Members may join within the registration window; courses cannot start | Scheduled start, or reasoned/confirmed **Start season now** |
| Active | Eligible admitted accounts may enroll while registration is open and play courses | Scheduled end, or reasoned/confirmed **Close season** |
| Closed | No new courses, queues or offers; started native matches retain authority | Explicit confirmed/reasoned archival after all interruptions are resolved |
| Archived | Persisted canonical standings and champion, with a versioned archive | Explicit successor; reasoned corrections remain possible |

Creating with **Start now** enters Active directly. Choosing dates exposes registration open/close and season start/end. Dates must leave an active enrollment window, finish within a year, and respect chronological bounds. Closing registration is independent of closing the season: existing courses may still queue in an active season after admission closes. Reopening registration cannot reopen a closed/archived season. Rescheduling forward is allowed only before any course or match exists and requires a reason/confirmation; closed seasons never resume.

## Unfinished course policy

The creation form and organizer controls display **finish-started-then-expire** before closure. Closure removes queues, cancels unaccepted offers without a result and records its policy in the audit. Already-started native matches may finish and contribute their real result. A course that reaches its fifth played match completes normally, including any genuinely eligible trophy. Otherwise remaining unplayed slots expire with a course-specific audit entry and visible completion notice. Earned results remain; no unplayed slot becomes a win/loss, complete course or transferred entry.

Starting, playing or review matches block archival. Lost engine memory is not restored from the course snapshot. An organizer must wait for a native result or explicitly void the interrupted assignment after acknowledged native closure/loss. Voiding never enters a replacement winner. Closing/archiving again is an accepted no-op with no duplicate expiration, archive revision or trophy. Registration invites expire at closure.

## Archive and successor

Archival saves the canonical leaderboard, derived champion, archive timestamp and revision. With no native wins there is no champion. The champion is the top canonical standing with played wins; no minimum completed-course requirement or official rating is implied. Casual seasons use the same community finish recognition, with no competitive trophy. A correction after archival recalculates standings/champion, revokes dependent awards, increments the archive revision and appends audit history; it does not reopen courses or move records to a new season.

**Plan next season** preserves league identity/format and creates new season IDs/dates/policy/legality stamp. It copies the existing membership and eligibility roster, preserving prior suspensions. It never copies courses, match offers or queue consent. New course submission remains explicit. Original members retain the older private season in their directory and profile history; a newcomer to a successor does not automatically gain membership in earlier private seasons. Past-season selectors contain only seasons the caller is authorized to read.

Metadata, archives and locked submissions survive restart. Queue consent does not. Existing native-generation/session/result rules remain unchanged. This is an atomic private-host registry, not a distributed transaction with XMage or a restoration of a running Java game.
