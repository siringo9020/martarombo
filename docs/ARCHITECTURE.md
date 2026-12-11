# Martarombo â€” Architecture

## Scope

This document describes the implemented architecture. The local KB-driven conversation engine and seed are applied in Production. Local browser media was tested; TURN and external-network behavior still need validation.

## Application

- Next.js 16.5.1 App Router application under `src/app`.
- `src/app/page.tsx` renders the home page and the `AnonymousSession` client component.
- `src/components/anonymous-session.tsx` manages anonymous session initialization, clan selection, visitor identity display, and periodic activity-based refresh attempts.
- Supabase clients use `@supabase/ssr`: browser client in `src/lib/supabase/client.ts`, server client in `src/lib/supabase/server.ts`.
- `src/proxy.ts` delegates to `src/lib/supabase/proxy.ts`, which refreshes auth claims/session cookies for matched requests.
- Browser and server clients use the public Supabase URL and publishable key. No service-role key is used in these client modules.

## Supabase data model

The database starts with `supabase/migrations/20261211024401_initial_martarombo_foundation.sql` and has additive catalog and Realtime authorization migrations after it.

- `ethnic_groups`: group codes, names, descriptions, and active status.
- `clans`: group-linked marga names, normalized names, verification status, and active status.
- `clan_aliases`: alternate names for clans.
- `clan_sources`: bibliographic/source metadata and publication/review state.
- `clan_verifications`: claims linking a clan to a source, with review state.
- `visitor_profiles`: one anonymous user's selected clan, allocated public number, gender, last-seen time, and expiry. Gender is nullable only for existing identities until the visitor makes the required choice.
- `kb_admins`: explicit curator UID allowlist; its membership is provisioned only through privileged database administration.
- `tarombo_people`: person or ancestor mentions with optional clan, source, locator, and provenance. A person row does not itself assert a lineage.
- `kb_entries`: general and genealogical knowledge with required topic and content; optional puak, person/clan endpoints, generation number, relationship label, optional title and notes, source metadata, and version grouping. Certainty and editorial status have defaults but do not gate use.
- `kb_entry_sources`: optional additional references per entry, marked `supports`, `conflicts`, or `context`. A linked source is required for each row; locator and provenance are optional.

The migration enables RLS. Active catalog rows are readable by anonymous and authenticated roles under their policies; only published sources are publicly readable. Visitors can select only their own profile when authenticated anonymously. Direct profile writes are not granted through policies; identity allocation is mediated by the RPC. Verification rows have no public read policy.

## Identity RPC

`public.select_clan_and_assign_identity(p_clan_id, p_gender)` is a `SECURITY DEFINER` PL/pgSQL function with an empty search path. It requires an anonymous authenticated user and a valid gender (`pria` or `wanita`), validates the selected active clan, serializes allocation by visitor and clan, reuses an unexpired identity for the same clan while updating gender and refreshing the 24-hour expiry, and otherwise assigns a random available number from 100 through 997. Execution is granted to `authenticated`, not `anon` or `PUBLIC`.

The client checks for an active identity during initialization. The component tracks pointer, keyboard, touch, and scroll activity; its timer attempts the RPC after activity and updates the displayed expiry on success.

## Online presence

`src/components/online-visitors.tsx` joins the private Realtime topic `martarombo:online` after an anonymous visitor has an identity. It tracks public display identity, gender, group and marga identifiers/names, and member kind. Presence `sync`, `join`, and `leave` events update the list, grouped by ethnic group and marga, with the current visitor's marga first. The UI data shape includes `kind: human | ai`; human visitors register Presence; virtual members are projected locally. The additive migration `20261213110000_authorize_anonymous_online_presence.sql` allows anonymous-authenticated users to read and publish Presence messages only on that topic. No online-status table is created; Presence exists only while Realtime connections remain active.

Migration `20261214120000_add_visitor_gender.sql` adds the constrained gender field and replaces the one-argument identity RPC with a two-argument version. It is applied to Production. Previously active identities with no gender are prompted to choose one; the RPC updates the existing row and preserves its public number and expiry policy.

## Communication V1

- `src/components/direct-conversation.tsx` sends one-to-one text over private Realtime Broadcast. Each direction uses `martarombo:dm:<recipient-uuid>:<sender-uuid>`; the authenticated sender can publish only on the topic whose final UUID is their own, and only the two UUID participants can read it. Chat invitations open the receiver's panel; a readiness signal prevents the initiator from sending before the receiver subscribes. The visible list exists only in component memory, capped at 200 items, and clears when the panel closes. No database message or conversation table exists.
- `src/components/online-visitors.tsx` exposes chat and separate audio/video call actions on each online human. Signaling uses private one-to-one topics at `martarombo:inbox:<recipient-uuid>:<sender-uuid>`. Only the UUID participants can read a topic, and the sender UUID in the topic must match `auth.uid()` to publish. Realtime Broadcast policies do not trust client-supplied sender fields for authorization.
- WebRTC uses browser offer/answer, ICE candidate exchange, microphone and camera streams. Signaling uses private Realtime Broadcast. Each online pair keeps its outgoing signaling channel subscribed for the lifetime of their Presence membership; this prevents overlapping ICE sends from replacing one another. ICE candidates received before a remote description are queued, then applied after `setRemoteDescription`. Calls expose ICE and PeerConnection states, have a 30-second setup timeout, and attempt one ICE restart after a disconnect. Tracks stop when the call ends; recording is not implemented.
- STUN uses Google's public endpoint. `/api/turn-credentials` can issue one-hour coturn REST credentials to an anonymous-authenticated visitor. The secret stays server-side in `TURN_SHARED_SECRET`; comma-separated relay URLs come from `TURN_URLS`. If absent, clients fall back to STUN and may fail behind restrictive NATs.
- For coturn, configure `use-auth-secret`, a `realm`, and `static-auth-secret` equal to the server-only `TURN_SHARED_SECRET`. A valid server environment example is `TURN_URLS=turn:relay.example.com:3478?transport=udp,turn:relay.example.com:3478?transport=tcp,turns:relay.example.com:5349?transport=tcp`. The relay host and its relay port range must be reachable by both browsers; `turns:` also requires working TLS. These values are not configured in the tested localhost environment.
- Realtime Broadcast is transport only; no conversation content is persisted. Message/member shapes allow a future `ai` sender, but only visitors connect in V1.
- Production migrations `20261215130000_fix_identity_rpc_conflict_target.sql`, `20261215131500_scope_inbox_channels_to_pair.sql`, `20261215133000_allow_pair_inbox_participants.sql`, and `20261215134500_directional_dm_channels.sql` address the identity RPC conflict and scope signaling/chat policies to pair topics. They are additive; the foundation migration was not changed.
- Two-session local browser validation confirmed Presence, ephemeral chat in both directions, call invitation/rejection, and presence removal after closing one browser. The initial call failure was traced to short-lived signaling channels: A produced an offer and ICE candidates while B received no offer. With stable outgoing signaling channels, both audio and video calls reached `PeerConnection=connected`, `ICE=connected`, and stable SDP. Each browser had live local and remote media tracks; audio/video elements were playing (`paused=false`, `readyState=4`). These were simulated devices on one machine using STUN. The authenticated TURN endpoint returned 503 because coturn configuration is absent; TURN and external-network behavior remain untested.
- A read-only Production query after the test found zero `realtime.messages` rows with a `martarombo:` topic and no public tables named for messages, conversations, chat, or calls.

## Martarombo AI: KB-driven conversation engine

- The two virtual members are projected for the visitor's chosen marga in the same Presence list and chat panel as human members. Pria uses public number 998 and Wanita 999; human allocation is limited to 100-997. No AI Auth account, profile, or separate chatbot UI exists. AI identities expose Chat only.
- Direct conversation keeps each visitor and persona's history in browser memory. The browser sends up to 24 bounded turns to /api/ai/reply. The endpoint checks Anonymous Auth, an active identity, origin, payload size, and per-instance usage limits; responses are not cached.
- src/lib/ai/conversation-engine.ts performs local token extraction, follow-up topic carryover from earlier user turns, rule-based intent recognition, entry selection, and varied Indonesian reply composition. The two personas use different phrasings. It can acknowledge stories and unknown topics. It does not generate unsupported factual claims or call an external LLM.
- Search uses the authenticated visitor session to call search_kb_for_visitor. This SECURITY DEFINER function verifies an active anonymous identity, bounds input terms and result count, reads kb_entries and primary clan_sources, and returns matching records ordered by lexical overlap plus clan/puak affinity. KB tables still have RLS and curator-only direct reads/writes. The RPC is read-only and its EXECUTE grant is authenticated only.
- The migration 20261219100000_kb_conversation_foundation.sql adds optional title, notes, and stable entry_key fields, the search RPC, six source records, and 26 idempotent seed entries. Migration 20261219103000_fix_kb_retrieval.sql corrects SQL least/greatest qualification in the function. Prior migrations and catalog rows were not changed.
- Seed topics cover the six catalog puak, the meaning of marga and tarombo, Lontung-Situmorang, Sipituama and its seven named branches in a Universitas Lampung thesis, distinct Situmorang birth-order accounts in Cornell eCommons and Katapedia, Dalihan Na Tolu, partuturan terms, and ulos. The original Cornell URL supplied for research did not resolve; the indexed Cornell bitstream with a different identifier was used. Sources are linked only to entries their contents support. There is no genealogical inference from catalog membership.
- Source, locator, provenance, certainty, verification status, and version grouping are optional context, not eligibility gates. Distinct versions remain separate entries. Visitor messages never become KB entries automatically. The admin page can add optional titles and notes along with existing fields.
- The route no longer requires OPENAI_API_KEY, MARTAROMBO_AI_MODEL, or SUPABASE_SERVICE_ROLE_KEY. Public Supabase URL and publishable key remain required by normal visitor authentication. No provider secret is sent to the browser. Usage limiting is process-local and should be shared across instances before scaling.
- Browser replies retain the existing 3-8 second elapsed delay and the guarded idle opening after about 150 seconds. No message, history, or call recording table is created.
- Production checks after migration showed 6 puak, 492 marga, 26 KB entries (19 with source links), and RLS enabled on KB tables. A two-session automated Production-backed check passed retrieval, follow-up, unknown-topic, persona difference, session separation, and unauthenticated RPC rejection. Full browser UI testing of this new engine has not been completed.
- The regression script creates two temporary anonymous identities when explicitly run with KB_TEST_ALLOW_PRODUCTION_WRITE=1. Such test profiles expire under the normal 24-hour identity policy; they are not deleted by the script.

### Adding knowledge

1. Use the curator page /admin/tarombo with a UID granted in kb_admins, or create an additive idempotent seed migration. Select a topic, add a concise factual entry, and optionally set title, notes, puak, marga, source, locator, provenance, and version grouping.
2. Store differing accounts as separate entries with the same variant_group_key and distinct version_label. Record what each source actually states; avoid turning an account into a universal family tree.
3. New entries are searchable immediately regardless of editorial status. Search quality is lexical, so include common names and terms in titles/content. Retrieval terms and local intent rules can be expanded in conversation-engine.ts for new topics.
4. Keep conversation messages in browser memory; never seed them into KB without a separate, deliberate knowledge contribution workflow.

## Catalog state

The schema supports six groups in `ethnic_groups` and group-scoped marga rows in `clans`, with aliases and source-linked verification records. The client loads active groups and clans, defaults to Batak Toba when available, and filters the marga choices by selected group. The six-puak catalog is seeded by migrations after the foundation; existing Batak Toba rows are preserved.
