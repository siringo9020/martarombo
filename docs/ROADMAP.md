# Martarombo â€” Roadmap

This roadmap distinguishes completed foundation work from upcoming stages. It records only stages supported by the repository and product instructions; it does not imply dates or unapproved scope.

## Foundation â€” implemented

- Supabase Anonymous Auth session initialization.
- Foundational data schema for ethnic groups, clans, aliases, sources, verifications, and visitor identities.
- RLS policies and constrained identity allocation through an RPC.
- Marga selection UI backed by active `clans` rows.
- Random three-digit identity display and client activity-based identity refresh attempts.

## Stage 1 â€” Six-puak catalog and group/marga selection â€” implemented as an initial directory-backed catalog

- Seed directory-listed marga memberships for Toba, Karo, Simalungun, Pakpak, Angkola, and Mandailing using additive migrations.
- Keep source references and catalog claims in `clan_sources` and `clan_verifications`; record spelling variants separately in `clan_aliases`.
- The selection UI now asks for a Batak group before showing its active marga list.
- Broader community and academic review can expand and refine this initial catalog; directory membership does not establish genealogy.

## Stage 2 â€” Anonymous visitor online presence â€” implemented

- Anonymous visitors publish temporary identity metadata using a private Supabase Realtime Presence channel.
- The online list groups visitors by Batak group and marga, prioritizes the current visitor's marga, and reacts to Presence sync, join, and leave events.
- Realtime authorization is scoped to anonymous sessions and the online topic; no online-status table is used.
- Human Presence is supplemented by projected virtual members described in Stage 7.

## Stage 3 â€” Gender on temporary visitor identity â€” implemented and applied to Production

- Require Pria or Wanita during identity formation.
- Store gender on `visitor_profiles` through the secured identity RPC; keep it on reload and activity refresh.
- Publish gender in temporary Presence state and show a gender icon for online identities.
- Existing active profiles without gender retain their number and are prompted to choose before joining Presence.

## Stage 4 â€” Unified communication V1 â€” implemented; local browser media tested

- Private one-to-one text chat uses direction-scoped Supabase Realtime Broadcast. Inviting the other visitor opens their panel, and the initiator waits for the receiver's subscription before enabling send. Message state stays in browser memory and is discarded when the session panel closes.
- Online entries provide chat and audio/video call actions.
- WebRTC handles media; private Realtime inbox Broadcast carries call invitations, SDP, and ICE signaling.
- Calls are not recorded. STUN is configured; coturn REST credentials are served by a server route when `TURN_URLS` and `TURN_SHARED_SECRET` are configured.
- Realtime policies scope inbox and direct-message channels to the two UUID participants; only the sender UUID encoded in a directional topic can publish.
- Two isolated local Chrome sessions verified online Presence, two-way chat, incoming call prompt, rejection, accept/signaling flow, and Presence removal after closing one browser. Production inspection found no persisted `martarombo:` rows in `realtime.messages` and no public chat/message/conversation/call tables.
- Audio and video calls now connect in two isolated local Chrome sessions over STUN. Both PeerConnections and ICE reached `connected`; each browser received live remote audio and video tracks, and media elements reached playback state. The prior failure was caused by per-signal channel creation during concurrent ICE exchange. One stable outgoing signaling channel per online peer resolved it.
- The authenticated TURN credentials endpoint still returns 503 because `TURN_URLS` and `TURN_SHARED_SECRET` are not configured in the tested environment. Configure a coturn-compatible relay, then verify TURN candidate selection, real devices, and calls across separate networks.

## Stage 5 â€” Flexible Tarombo Knowledge Base foundation â€” implemented in Production

- The additive migration `20261217100000_flexible_tarombo_knowledge.sql` replaced the strict claim shape with `kb_entries` and `kb_entry_sources`. Entries can describe general or genealogical topics, with optional puak, person/marga subject, source, locator, provenance, and version grouping. Existing catalog rows and foreign keys remain in place.
- The source-review gates were removed. Status and certainty remain editorial metadata, never a prerequisite for storing or using an entry. RLS and the explicit curator UID allowlist remain; the admin form now supports source-optional entries and people.
- Production verification found 6 puak, 492 marga, 4 sources, and 2 visitor profiles intact. That was the pre-seed state; the current entry count is recorded in Stage 6. Directory marga membership alone does not establish genealogy.

## Stage 6 — Seeded Knowledge Base and bounded retrieval — implemented in Production

- Additive migrations 20261219100000_kb_conversation_foundation.sql and 20261219103000_fix_kb_retrieval.sql added optional title, notes, stable seed key, a read-only visitor search RPC, and 26 entries. Nineteen entries link to an applicable source. Six puak, 492 catalog marga, and visitor profiles remained intact.
- Situmorang material includes Lontung and the seven Sipituama names in a Universitas Lampung thesis. Cornell eCommons and Katapedia birth-order accounts are stored as separate versions. Dalihan Na Tolu, partuturan, ulos, and catalog puak entries provide other starting topics. No universal genealogy is inferred.
- Direct KB table access remains curator-only under RLS. The search RPC checks an active anonymous visitor, bounds terms/results, and does not require a service-role key. Sources, certainty, and editorial status are not eligibility gates. A curator UID must still be assigned explicitly before using the admin workbench.

## Stage 7 — Two virtual online personas — implemented locally

- Pria and Wanita use projected identities 998 and 999 for the selected marga, without AI accounts or visual differentiation from humans. Only human members expose Audio and Video.
- Both open the existing chat panel. The browser keeps their histories separate from each other and from other visitor sessions, and uses the existing 3-8 second reply timing and guarded idle opening.

## Stage 8 — Local KB-driven conversation engine — implemented and Production-backed retrieval tested

- /api/ai/reply now uses local retrieval, intent rules, context terms from recent turns, persona-specific phrasing, and response composition from KB entries. OpenAI calls, provider configuration, and service-role retrieval are removed. No external AI API is required.
- An automated two-session check verified Situmorang content retrieval, follow-up about the second Sipituama branch, unknown-topic acknowledgment, differing persona replies, session separation, and unauthenticated RPC denial. Lint and build passed.
- Further work: grow sourced and community-contributed knowledge across all six puak and marga; improve rule-based handling of more intents and references; test the new engine through two real browser UI sessions; move the per-instance usage limiter to a shared service before multi-instance scale. Broad natural language understanding remains limited by the local rules and available KB content.

## Ongoing catalog work

- Continue reviewing and extending the six-puak catalog and its variants from additional references. Catalog membership alone does not establish genealogy.

These stages do not authorize changing product decisions. Genealogical relationships must not be invented. No delivery dates or additional features are established by this roadmap.
