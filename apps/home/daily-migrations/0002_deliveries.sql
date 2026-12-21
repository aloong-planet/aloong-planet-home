CREATE TABLE daily_deliveries (
  day TEXT PRIMARY KEY,
  sequence INTEGER NOT NULL CHECK (sequence > 0),
  digest TEXT NOT NULL
);
