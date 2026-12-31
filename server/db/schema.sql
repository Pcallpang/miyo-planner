CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  google_sub text UNIQUE NOT NULL,
  email text,
  name text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS google_tokens (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  enc_tokens text NOT NULL,
  calendar_id text NOT NULL DEFAULT 'primary',
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS app_state (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS procurement_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL,
  purpose text,
  budget_item text,
  requester text,
  total_amount bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS procurement_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES procurement_requests(id) ON DELETE CASCADE,
  name text NOT NULL,
  spec text,
  unit text NOT NULL DEFAULT '개',
  qty integer NOT NULL DEFAULT 1,
  unit_price bigint NOT NULL DEFAULT 0,
  amount bigint NOT NULL DEFAULT 0,
  vendor text,
  source_url text,
  sort_order integer NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS feature_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text text NOT NULL,
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS feature_request_votes (
  request_id uuid NOT NULL REFERENCES feature_requests(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (request_id, user_id)
);
CREATE TABLE IF NOT EXISTS messenger_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source text NOT NULL DEFAULT 'brity',
  dedup_hash text NOT NULL,
  sender text,
  received_at timestamptz,
  body_excerpt text NOT NULL,
  events jsonb NOT NULL DEFAULT '[]'::jsonb,
  todos jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, dedup_hash)
);
CREATE TABLE IF NOT EXISTS community_tools (
  id text PRIMARY KEY,
  author_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  author_name text NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  category text NOT NULL,
  kind text NOT NULL DEFAULT 'html',
  html_code text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft',
  review_note text,
  version integer NOT NULL DEFAULT 1,
  is_official boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS community_tool_installs (
  tool_id text NOT NULL REFERENCES community_tools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  installed boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tool_id, user_id)
);
CREATE TABLE IF NOT EXISTS community_tool_likes (
  tool_id text NOT NULL REFERENCES community_tools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tool_id, user_id)
);
CREATE TABLE IF NOT EXISTS community_tool_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tool_id text NOT NULL REFERENCES community_tools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  author_name text NOT NULL,
  text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS community_tool_data (
  tool_id text NOT NULL REFERENCES community_tools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tool_id, user_id)
);
-- Supabase 공개 API(anon 키)로 표를 읽고 쓰지 못하게 막는다. 앱 서버는 postgres
-- 역할(RLS 무시)로 접속하므로 정책 없이 켜기만 해도 동작에 영향이 없다.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE google_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE procurement_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE procurement_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE feature_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE feature_request_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE messenger_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_tools ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_tool_installs ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_tool_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_tool_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_tool_data ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS class_elections (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  config jsonb NOT NULL,
  tickets jsonb NOT NULL,
  plan jsonb NOT NULL,
  totals jsonb NOT NULL DEFAULT '{}',
  turnout integer NOT NULL DEFAULT 0,
  closed boolean NOT NULL DEFAULT false,
  expires timestamptz NOT NULL DEFAULT now() + interval '24 hours'
);
ALTER TABLE class_elections ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS election_owner ON class_elections(owner_id);

CREATE TABLE IF NOT EXISTS classroom_polls (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  state jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE classroom_polls ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS classroom_polls_by_owner ON classroom_polls(owner_id,created_at DESC);
