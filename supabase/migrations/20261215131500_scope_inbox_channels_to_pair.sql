-- Use the authenticated UUIDs in the private signaling topic. Realtime runs
-- write policies during channel authorization before a broadcast payload exists,
-- so participant checks cannot depend on message body fields.
DROP POLICY IF EXISTS "anonymous visitors can read own communication inbox" ON realtime.messages;
DROP POLICY IF EXISTS "anonymous visitors can send communication invitations" ON realtime.messages;

CREATE POLICY "anonymous visitors can read addressed communication inbox"
ON realtime.messages FOR SELECT TO authenticated
USING (
  extension = 'broadcast'
  AND realtime.topic() ~ '^martarombo:inbox:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND split_part(realtime.topic(), ':', 1) = 'martarombo'
  AND split_part(realtime.topic(), ':', 2) = 'inbox'
  AND split_part(realtime.topic(), ':', 3) = auth.uid()::text
  AND (auth.jwt() ->> 'is_anonymous') = 'true'
);

CREATE POLICY "anonymous visitors can send to addressed communication inbox"
ON realtime.messages FOR INSERT TO authenticated
WITH CHECK (
  extension = 'broadcast'
  AND realtime.topic() ~ '^martarombo:inbox:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND split_part(realtime.topic(), ':', 1) = 'martarombo'
  AND split_part(realtime.topic(), ':', 2) = 'inbox'
  AND split_part(realtime.topic(), ':', 4) = auth.uid()::text
  AND (auth.jwt() ->> 'is_anonymous') = 'true'
);

NOTIFY pgrst, 'reload schema';
