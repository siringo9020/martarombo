-- Bind the sender fields in direct-message broadcasts to the authenticated
-- anonymous user and the other participant in the topic.
DROP POLICY IF EXISTS "anonymous conversation participants can send direct broadcasts" ON realtime.messages;
CREATE POLICY "anonymous conversation participants can send direct broadcasts"
ON realtime.messages FOR INSERT TO authenticated
WITH CHECK (
  extension = 'broadcast'
  AND split_part(realtime.topic(), ':', 1) = 'martarombo'
  AND split_part(realtime.topic(), ':', 2) = 'dm'
  AND (split_part(realtime.topic(), ':', 3) = auth.uid()::text
       OR split_part(realtime.topic(), ':', 4) = auth.uid()::text)
  AND payload ->> 'fromId' = auth.uid()::text
  AND payload ->> 'toId' = CASE
    WHEN split_part(realtime.topic(), ':', 3) = auth.uid()::text
      THEN split_part(realtime.topic(), ':', 4)
    ELSE split_part(realtime.topic(), ':', 3)
  END
  AND (auth.jwt() ->> 'is_anonymous') = 'true'
);

NOTIFY pgrst, 'reload schema';
