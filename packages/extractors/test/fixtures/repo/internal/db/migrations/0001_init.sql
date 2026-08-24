-- +goose Up
CREATE TABLE challenges (
    id            uuid PRIMARY KEY,
    slug          text NOT NULL,
    category      text NOT NULL CHECK (category IN
                    ('web','pwn','crypto')),
    scoring       text NOT NULL DEFAULT 'dynamic' CHECK (scoring IN ('static','dynamic')),
    mem_limit_mb  integer NOT NULL DEFAULT 256 CHECK (mem_limit_mb BETWEEN 16 AND 8192),
    CONSTRAINT uq_challenges_slug UNIQUE (slug)
);

CREATE TABLE instances (
    id          uuid PRIMARY KEY,
    host_port   integer CHECK (host_port IS NULL OR host_port BETWEEN 30000 AND 30999)
);

CREATE INDEX idx_instances_port ON instances (host_port);

-- +goose Down
DROP TABLE instances;
DROP TABLE challenges;
