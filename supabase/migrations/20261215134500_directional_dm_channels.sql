-- Directional topic format: martarombo:dm:<recipient UUID>:<sender UUID>.
-- Both participants can subscribe to the direction, while only its sender can
-- publish. This binds sender authority to auth.uid() rather than client fields.
DROP POLICY IF EXISTS "anonymous conversation participants can read direct broadcasts" ON realtime.messages;
DROP POLICY IF EXISTS "anonymous conversation participants can send direct broadcasts" ON realtime.messages;

CREATE POLICY "anonymous direct conversation participants can read broadcasts"
ON realtime.messages FOR SELECT TO authenticated
USING (
  extension = 'broadcast'
  AND realtime.topic() ~ '^martarombo:dm:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND split_part(realtime.topic(), ':', 1) = 'martarombo'
  AND split_part(realtime.topic(), ':', 2) = 'dm'
  AND (auth.uid()::text = split_part(realtime.topic(), ':', 3)
       OR auth.uid()::text = split_part(realtime.topic(), ':', 4))
  AND (auth.jwt() ->> 'is_anonymous') = 'true'
);

CREATE POLICY "anonymous direct conversation sender can publish broadcasts"
ON realtime.messages FOR INSERT TO authenticated
WITH CHECK (
  extension = 'broadcast'
  AND realtime.topic() ~ '^martarombo:dm:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND split_part(realtime.topic(), ':', 1) = 'martarombo'
  AND split_part(realtime.topic(), ':', 2) = 'dm'
  AND split_part(realtime.topic(), ':', 4) = auth.uid()::text
  AND (auth.jwt() ->> 'is_anonymous') = 'true'
);
