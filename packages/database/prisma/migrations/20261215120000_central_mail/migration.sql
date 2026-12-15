CREATE TABLE central_mail_sync (
  mailbox TEXT PRIMARY KEY, cursor TEXT, delta_link TEXT, state TEXT NOT NULL DEFAULT 'READY',
  attempts INTEGER NOT NULL DEFAULT 0, next_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  owner TEXT, lease_until TIMESTAMPTZ, last_success TIMESTAMPTZ, last_error TEXT
);
CREATE TABLE central_mail_messages (
  id TEXT PRIMARY KEY, mailbox TEXT NOT NULL, remote_id TEXT NOT NULL, internet_id TEXT, conversation_id TEXT,
  subject TEXT NOT NULL DEFAULT '', sender JSONB, recipients JSONB, cc JSONB,
  body_html TEXT NOT NULL DEFAULT '', body_text TEXT NOT NULL DEFAULT '', received_at TIMESTAMPTZ,
  content_hash TEXT NOT NULL, processing_status TEXT NOT NULL DEFAULT 'NEW', removed BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE(mailbox,remote_id)
);
CREATE INDEX central_mail_message_queue ON central_mail_messages(mailbox,processing_status,updated_at);
CREATE TABLE central_mail_attachments (
  id TEXT PRIMARY KEY, message_id TEXT NOT NULL REFERENCES central_mail_messages(id) ON DELETE CASCADE,
  remote_id TEXT NOT NULL, filename TEXT NOT NULL, content_type TEXT, content_hash TEXT NOT NULL,
  content BYTEA, inline BOOLEAN NOT NULL DEFAULT false, supported BOOLEAN NOT NULL DEFAULT true,
  UNIQUE(message_id,remote_id)
);
CREATE TABLE central_mail_outbox (
  id TEXT PRIMARY KEY, mailbox TEXT NOT NULL, module TEXT NOT NULL, actor_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL, content_hash TEXT NOT NULL, payload JSONB NOT NULL,
  state TEXT NOT NULL DEFAULT 'QUEUED', attempts INTEGER NOT NULL DEFAULT 0, next_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  lease_until TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), accepted_at TIMESTAMPTZ,
  sent_copy_id TEXT, last_error TEXT, UNIQUE(mailbox,idempotency_key)
);
CREATE INDEX central_mail_outbox_queue ON central_mail_outbox(state,next_at);
CREATE TABLE central_mail_events (
  id BIGSERIAL PRIMARY KEY, mailbox TEXT NOT NULL, entity_id TEXT, kind TEXT NOT NULL,
  code TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
