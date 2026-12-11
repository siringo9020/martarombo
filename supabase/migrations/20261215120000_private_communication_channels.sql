-- Private, non-persistent Realtime transport for direct chat and call invitations.
-- Broadcast payloads are not inserted into public application tables.
DROP POLICY IF EXISTS "anonymous visitors can read own communication inbox" ON realtime.messages;
CREATE POLICY "anonymous visitors can read own communication inbox"
ON realtime.messages FOR SELECT TO authenticated
USING (
  extension = 'broadcast'
  AND realtime.topic() = 'martarombo:inbox:' || auth.uid()::text
  AND (auth.jwt() ->> 'is_anonymous') = 'true'
);

DROP POLICY IF EXISTS "anonymous visitors can send communication invitations" ON realtime.messages;
CREATE POLICY "anonymous visitors can send communication invitations"
ON realtime.messages FOR INSERT TO authenticated
WITH CHECK (
  extension = 'broadcast'
  AND realtime.topic() LIKE 'martarombo:inbox:%'
  AND split_part(realtime.topic(), ':', 1) = 'martarombo'
  AND split_part(realtime.topic(), ':', 2) = 'inbox'
  AND payload ->> 'fromId' = auth.uid()::text
  AND payload ->> 'toId' = split_part(realtime.topic(), ':', 3)
  AND (auth.jwt() ->> 'is_anonymous') = 'true'
);

DROP POLICY IF EXISTS "anonymous conversation participants can read direct broadcasts" ON realtime.messages;
CREATE POLICY "anonymous conversation participants can read direct broadcasts"
ON realtime.messages FOR SELECT TO authenticated
USING (
  extension = 'broadcast'
  AND split_part(realtime.topic(), ':', 1) = 'martarombo'
  AND split_part(realtime.topic(), ':', 2) = 'dm'
  AND (split_part(realtime.topic(), ':', 3) = auth.uid()::text
       OR split_part(realtime.topic(), ':', 4) = auth.uid()::text)
  AND (auth.jwt() ->> 'is_anonymous') = 'true'
);

DROP POLICY IF EXISTS "anonymous conversation participants can send direct broadcasts" ON realtime.messages;
CREATE POLICY "anonymous conversation participants can send direct broadcasts"
ON realtime.messages FOR INSERT TO authenticated
WITH CHECK (
  extension = 'broadcast'
  AND split_part(realtime.topic(), ':', 1) = 'martarombo'
  AND split_part(realtime.topic(), ':', 2) = 'dm'
  AND (split_part(realtime.topic(), ':', 3) = auth.uid()::text
       OR split_part(realtime.topic(), ':', 4) = auth.uid()::text)
  AND (auth.jwt() ->> 'is_anonymous') = 'true'
);

NOTIFY pgrst, 'reload schema';
