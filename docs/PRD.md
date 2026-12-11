# Martarombo — Product Requirements Document

## Status and authority

This document records product decisions provided for Martarombo. It is the primary product decision reference. Implemented behavior is described separately from intended behavior; a requirement in this document does not imply that its feature is already implemented.

## Product direction

Martarombo is a place for Batak people to connect and talk, starting with Batak Toba. Its data and product architecture should be extensible to other Batak groups.

## Identity and access decisions

- There is no manual registration or conventional login.
- Visitors use Supabase Anonymous Auth.
- A visitor's public identity is their selected marga and a randomly assigned three-digit number.
- Visitors choose Pria or Wanita when forming an identity; this choice is stored with the temporary visitor identity.
- Identity lasts 24 hours and is renewed while the visitor is active.
- Do not change these decisions without product approval.

## Conversation decisions

- Do not store messages, chat history, or AI conversation history in the database.
- Chat uses temporary realtime communication.
- AI and people appear in one online user list and use one conversation system.
- For the visitor's selected marga, always show two virtual online members: one Pria persona and one Wanita persona. Their identities are shared and consistent for that marga across visitors; each visitor's conversation context is isolated. This two-persona decision replaces the earlier singular AI identity wording.
- Generate these identities automatically. Do not create AI profiles manually one by one.
- AI supports text chat in the existing conversation panel. AI cannot initiate or receive audio or video calls, and its entries have no call buttons.

## AI identity and presentation — implemented in the local application

- Both virtual members use the same marga as the visitor and a public identity in the marga + three-digit format used by people. Their generated number and identity must remain consistent; avoid confusing them with an active human identity.
- Do not use public names such as “AI Bot”, “Chatbot”, or “AI Assistant”. The latest product decision requires no visual distinction from human members: the same gender icon, identity format, list layout, and chat panel, with no badge or label. AI entries offer text chat only. The persona must answer truthfully if asked directly whether it is AI.
- The two members are available even when no other human is online. They represent one male and one female persona of a single Martarombo AI Engine, not separate manually maintained agents.
- AI must not claim to be a real human, invent personal experiences, or claim an ancestry or family relationship it cannot substantiate.

## AI conversation behavior — KB-driven engine

- Speak naturally in everyday Indonesian, using Batak expressions only where they fit. Avoid formulaic, repetitive, excessively formal, customer-service, or stereotypical AI phrasing.
- Use active browser-memory turns to resolve follow-up questions, respond to stories, ask relevant questions, and keep the topic moving. The local rule-based engine has bounded intent recognition and language variation; broad human-like comprehension and opinion generation are not yet implemented.
- Give the Pria and Wanita personas reasonably distinct communication styles; changing a gender label alone is insufficient. Their style must not imply fabricated biographies or lived experiences.
- Use an approximately 3–8 second response delay. A persona may initiate a conversation after roughly 2–3 minutes of visitor inactivity, based on the last activity time and with safeguards against repeated unsolicited messages.
- Conversation messages and context exist only in browser memory during the active session. Closing the session discards them; no permanent message, chat-history, or AI-context table is permitted.

## Tarombo knowledge and conversation — initial KB and local retrieval implemented

- The Tarombo Knowledge Base is a source of insight for Martarombo AI, not an institution that validates or certifies genealogy. It can hold knowledge about marga, puak, history, origins, tarombo, ancestors, customs, partuturan, Dalihan Na Tolu, relationships between marga, and multiple versions of a story.
- Knowledge can be entered and used without a source, provenance note, certainty rating, or curator approval. Record these details when available because they help explain context; do not make them prerequisites for every entry or AI answer. An editorial review status, if present, is context rather than an eligibility gate.
- Keep differing tarombo versions side by side. AI should explain their differences naturally without forcing one account to be the only truth. It must not invent a specific lineage, kinship link, historical source, or personal experience.
- The current KB-driven conversation engine uses Martarombo KB as its sole source of factual answers. It does not call OpenAI or another LLM. When no relevant entry exists it acknowledges the gap and continues conversation. This supersedes the earlier allowance for model-general knowledge in the current implementation.
- Information shared by a visitor may shape that visitor's active conversation. Do not automatically promote it to general genealogical knowledge or merge it into other visitors' contexts. Conversation messages and context remain in browser memory only.
- AI follows the conversation, asks relevant questions, offers opinions, and develops topics. When it does not know something, it acknowledges that naturally and continues the conversation; missing sources must not stop dialogue.

## Cultural and catalog decisions

- Do not invent family trees or genealogical relationships.
- The catalog supports Batak Toba, Karo, Simalungun, Pakpak, Angkola, and Mandailing; its group-aware structure remains extensible.
- Marga catalog data must use accountable sources; references belong in the existing source and verification database structure.
- Do not change product decisions without approval.

## Current implementation status

Implemented: browser-side Supabase Anonymous Auth session creation, active-group and active-clan loading, group-then-marga and gender selection, identity allocation through a secured RPC, and activity-based renewal. Anonymous visitors share a live online list through Supabase Realtime Presence. One-to-one text chat uses Realtime Broadcast with browser-memory-only history; 1-on-1 audio/video uses WebRTC with Realtime signaling. Neither messages nor calls are recorded or stored in application tables.

The flexible Tarombo Knowledge Base schema and curator-only admin page are implemented in Production. `kb_entries` supports general and genealogical topics with optional puak, person/marga references, title, notes, source, locator, provenance, and version grouping. Status and certainty remain metadata; review triggers do not block entries. The initial seed contains 26 entries, including Situmorang and Sipituama accounts with distinct source versions, Dalihan Na Tolu, and all six catalog puak. Curator access requires explicit privileged assignment of an anonymous Auth UID; no curator has been assigned yet.

Implemented locally: two projected virtual members for the visitor's marga, using reserved public numbers 998 and 999; unified text chat; browser-memory context separated by visitor session and persona; a server-side reply endpoint with identity validation, bounded input and use limits; and local retrieval and response composition from `kb_entries`. The server uses the visitor's Supabase session to call a bounded, read-only KB RPC. An idle timer can open a persona conversation after about 2.5 minutes without visitor activity, once per active page session. No AI profile, message, conversation, or call-recording table was created.

No provider API key, model name, or service-role key is needed for AI replies. An automated two-session Production-backed check verified seeded Situmorang retrieval, a follow-up about the second Sipituama branch, unknown-topic handling, persona response differences, and an unauthenticated RPC rejection. Full browser-level conversation quality and broad context understanding remain to be tested. Earlier local browser tests verified projected identities, shared human Presence, two-way ephemeral human chat, and audio/video WebRTC over STUN with simulated devices; real devices, TURN relay, and different networks still require verification.
