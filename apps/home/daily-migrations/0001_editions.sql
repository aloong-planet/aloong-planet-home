CREATE TABLE editions (
  day TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK (revision > 0),
  number INTEGER NOT NULL CHECK (number > 0),
  published TEXT NOT NULL,
  modified TEXT NOT NULL,
  correction TEXT NOT NULL,
  body TEXT NOT NULL CHECK (json_valid(body)),
  PRIMARY KEY(day,revision)
);
CREATE UNIQUE INDEX edition_numbers ON editions(number) WHERE revision = 1;
CREATE VIEW current_editions AS
  SELECT * FROM editions AS e WHERE e.revision = (
    SELECT max(revision) FROM editions WHERE day = e.day
  );
CREATE TABLE runs (
  id TEXT PRIMARY KEY,
  day TEXT NOT NULL,
  scheduled TEXT NOT NULL,
  finished TEXT NOT NULL,
  outcome TEXT NOT NULL,
  sources TEXT NOT NULL,
  selected INTEGER NOT NULL
);
