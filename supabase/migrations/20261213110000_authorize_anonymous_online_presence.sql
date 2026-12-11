-- Temporary online presence uses Realtime only; no online-status table is added.
-- Restrict read/write presence messages to anonymous Auth visitors on one topic.
DROP POLICY IF EXISTS "anonymous visitors can read martarombo presence" ON realtime.messages;
CREATE POLICY "anonymous visitors can read martarombo presence"
ON realtime.messages
FOR SELECT
TO authenticated
USING (
  realtime.topic() = 'martarombo:online'
  AND extension = 'presence'
  AND (auth.jwt() ->> 'is_anonymous') = 'true'
);

DROP POLICY IF EXISTS "anonymous visitors can publish martarombo presence" ON realtime.messages;
CREATE POLICY "anonymous visitors can publish martarombo presence"
ON realtime.messages
FOR INSERT
TO authenticated
WITH CHECK (
  realtime.topic() = 'martarombo:online'
  AND extension = 'presence'
  AND (auth.jwt() ->> 'is_anonymous') = 'true'
);
