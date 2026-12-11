-- A sender must also be able to join its private one-to-one signaling channel.
-- Each topic names exactly the recipient and the authenticated sender.
DROP POLICY IF EXISTS "anonymous visitors can read addressed communication inbox" ON realtime.messages;

CREATE POLICY "anonymous visitors can read pair communication inbox"
ON realtime.messages FOR SELECT TO authenticated
USING (
  extension = 'broadcast'
  AND realtime.topic() ~ '^martarombo:inbox:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND split_part(realtime.topic(), ':', 1) = 'martarombo'
  AND split_part(realtime.topic(), ':', 2) = 'inbox'
  AND (auth.uid()::text = split_part(realtime.topic(), ':', 3)
       OR auth.uid()::text = split_part(realtime.topic(), ':', 4))
  AND (auth.jwt() ->> 'is_anonymous') = 'true'
);
