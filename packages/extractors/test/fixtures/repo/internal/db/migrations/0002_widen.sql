-- +goose Up
-- Drop 0001's inline auto-named CHECK by definition, then add a named, wider one.
-- +goose StatementBegin
DO $$
DECLARE cn text;
BEGIN
    SELECT conname INTO cn FROM pg_constraint
     WHERE conrelid = 'instances'::regclass AND contype = 'c'
       AND pg_get_constraintdef(oid) LIKE '%30999%';
    IF cn IS NOT NULL THEN
        EXECUTE format('ALTER TABLE instances DROP CONSTRAINT %I', cn);
    END IF;
END $$;
-- +goose StatementEnd
ALTER TABLE instances ADD CONSTRAINT chk_instances_host_port_range
    CHECK (host_port IS NULL OR host_port BETWEEN 30000 AND 32767);

-- The valid scoring modes become a runtime registry, so the CHECK goes.
ALTER TABLE challenges DROP CONSTRAINT IF EXISTS challenges_scoring_check;
ALTER TABLE challenges ADD COLUMN type text NOT NULL DEFAULT 'standard';

-- +goose Down
ALTER TABLE challenges DROP COLUMN type;
ALTER TABLE challenges ADD CONSTRAINT challenges_scoring_check CHECK (scoring IN ('static','dynamic'));
ALTER TABLE instances DROP CONSTRAINT chk_instances_host_port_range;
ALTER TABLE instances ADD CONSTRAINT instances_host_port_check
    CHECK (host_port IS NULL OR host_port BETWEEN 30000 AND 30999);
