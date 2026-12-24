ALTER TABLE upgrade_test.products ADD COLUMN must_rollback text;
SELECT 1 / 0;
