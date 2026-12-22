CREATE TABLE IF NOT EXISTS item (kind TEXT, name TEXT, value TEXT NOT NULL, PRIMARY KEY(kind,name));
CREATE TABLE IF NOT EXISTS evidence(id INTEGER PRIMARY KEY, place TEXT, start INTEGER, end INTEGER, json TEXT);
CREATE INDEX IF NOT EXISTS regional ON evidence(place,start,end);
PRAGMA user_version=1;
