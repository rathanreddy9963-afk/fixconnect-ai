-- FixConnect AI schema (SQLite). Applied automatically at server start (idempotent).

CREATE TABLE IF NOT EXISTS users (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  role        TEXT    NOT NULL CHECK (role IN ('customer','technician')),
  name        TEXT    NOT NULL,
  email       TEXT    NOT NULL,                -- stored lower-case
  phone       TEXT    NOT NULL,                -- as entered
  phone_norm  TEXT    NOT NULL,                -- digits only, used for login/uniqueness
  pw_hash     TEXT    NOT NULL,                -- scrypt$<salt>$<hash>
  skill       TEXT,                            -- technicians only
  tech_code   TEXT    UNIQUE,                  -- technicians only, e.g. TECH-2005
  online      INTEGER NOT NULL DEFAULT 1,      -- technician availability toggle
  created_at  TEXT    NOT NULL,
  UNIQUE (role, email),
  UNIQUE (role, phone_norm)
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash  TEXT    PRIMARY KEY,             -- SHA-256 of the cookie token (raw token is never stored)
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TEXT    NOT NULL,
  expires_at  TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

-- One row = one service request. Shared by both portals:
--   customer view : status 0..5  (Booked, Technician assigned, On the way, Arrived, In progress, Completed)
--   technician view: status-1    (Accepted, On the way, Arrived, In progress, Completed)
CREATE TABLE IF NOT EXISTS bookings (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id    INTEGER NOT NULL REFERENCES users(id),
  technician_id  INTEGER REFERENCES users(id),           -- NULL until a technician accepts
  service        TEXT    NOT NULL,
  note           TEXT    NOT NULL DEFAULT '',
  address_label  TEXT    NOT NULL DEFAULT 'Home',
  address        TEXT    NOT NULL,                       -- full address: only revealed to the assigned technician
  area           TEXT    NOT NULL,                       -- coarse area: shown on open requests
  sched_date     TEXT    NOT NULL,                       -- display strings, exactly as the portals use them
  sched_time     TEXT    NOT NULL,
  estimate       INTEGER NOT NULL DEFAULT 0,
  requested_tech TEXT    NOT NULL DEFAULT '',            -- technician the customer picked in the UI (informational)
  status         INTEGER NOT NULL DEFAULT 0 CHECK (status BETWEEN 0 AND 5),
  cancelled      INTEGER NOT NULL DEFAULT 0,
  created_at     TEXT    NOT NULL,
  updated_at     TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bookings_customer ON bookings(customer_id);
CREATE INDEX IF NOT EXISTS idx_bookings_tech     ON bookings(technician_id);
CREATE INDEX IF NOT EXISTS idx_bookings_open     ON bookings(status, cancelled, technician_id);

CREATE TABLE IF NOT EXISTS messages (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_id   INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  sender_id    INTEGER NOT NULL REFERENCES users(id),
  sender_role  TEXT    NOT NULL CHECK (sender_role IN ('customer','technician')),
  body         TEXT    NOT NULL,
  created_at   TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_booking ON messages(booking_id, id);

-- Requests a technician declined (or cancelled after accepting) so they are not offered again.
CREATE TABLE IF NOT EXISTS declines (
  booking_id    INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  technician_id INTEGER NOT NULL REFERENCES users(id),
  PRIMARY KEY (booking_id, technician_id)
);
