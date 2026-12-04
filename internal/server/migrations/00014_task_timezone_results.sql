-- +goose Up
-- Scheduled tasks run in a chosen time zone (new tasks default to the
-- admin's browser zone; earlier tasks keep UTC, which is how they ran).
ALTER TABLE scheduled_tasks ADD COLUMN timezone text NOT NULL DEFAULT 'UTC';
-- What the last run did: devices sent to, and devices skipped because their
-- OS can't run the script's shell.
ALTER TABLE scheduled_tasks ADD COLUMN last_run_devices integer;
ALTER TABLE scheduled_tasks ADD COLUMN last_run_skipped integer;
-- Which task sent a command, so a task can show the results of its last run.
ALTER TABLE commands ADD COLUMN task_id uuid REFERENCES scheduled_tasks(id) ON DELETE SET NULL;
CREATE INDEX commands_task_idx ON commands (task_id, created_at DESC) WHERE task_id IS NOT NULL;

-- +goose Down
DROP INDEX commands_task_idx;
ALTER TABLE commands DROP COLUMN task_id;
ALTER TABLE scheduled_tasks DROP COLUMN last_run_skipped;
ALTER TABLE scheduled_tasks DROP COLUMN last_run_devices;
ALTER TABLE scheduled_tasks DROP COLUMN timezone;
