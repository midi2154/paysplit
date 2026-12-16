-- PaySplit ledger invariants: balanced entries, positive lines, matching currency, append-only.
-- These are database-level guarantees, not application conventions.

CREATE OR REPLACE FUNCTION paysplit_check_entry_balanced(p_entry_id uuid)
RETURNS void AS $$
DECLARE
  d numeric;
  c numeric;
  n integer;
BEGIN
  SELECT COALESCE(SUM(CASE WHEN direction = 'debit' THEN amount_minor ELSE 0 END), 0),
         COALESCE(SUM(CASE WHEN direction = 'credit' THEN amount_minor ELSE 0 END), 0),
         COUNT(*)
    INTO d, c, n
    FROM ledger_lines
   WHERE entry_id = p_entry_id;

  IF n < 2 THEN
    RAISE EXCEPTION 'Journal entry % must have at least two lines (has %)', p_entry_id, n;
  END IF;
  IF d <> c THEN
    RAISE EXCEPTION 'Unbalanced journal entry %: debits % <> credits %', p_entry_id, d, c;
  END IF;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION paysplit_check_line_balanced()
RETURNS trigger AS $$
BEGIN
  PERFORM paysplit_check_entry_balanced(NEW.entry_id);
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION paysplit_check_entry_balanced_on_entry()
RETURNS trigger AS $$
BEGIN
  PERFORM paysplit_check_entry_balanced(NEW.id);
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER ledger_lines_balanced
  AFTER INSERT ON ledger_lines
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION paysplit_check_line_balanced();

CREATE CONSTRAINT TRIGGER journal_entries_balanced
  AFTER INSERT ON journal_entries
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION paysplit_check_entry_balanced_on_entry();

CREATE OR REPLACE FUNCTION paysplit_check_line_valid()
RETURNS trigger AS $$
DECLARE
  acct_currency char(3);
BEGIN
  IF NEW.amount_minor <= 0 THEN
    RAISE EXCEPTION 'Ledger line amount must be positive';
  END IF;
  IF NEW.direction NOT IN ('debit', 'credit') THEN
    RAISE EXCEPTION 'Ledger line direction must be debit or credit';
  END IF;
  SELECT currency INTO acct_currency FROM ledger_accounts WHERE id = NEW.account_id;
  IF acct_currency IS NULL THEN
    RAISE EXCEPTION 'Ledger account % does not exist', NEW.account_id;
  END IF;
  IF acct_currency <> NEW.currency THEN
    RAISE EXCEPTION 'Ledger line currency % does not match account currency %', NEW.currency, acct_currency;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER ledger_lines_valid
  BEFORE INSERT OR UPDATE ON ledger_lines
  FOR EACH ROW EXECUTE FUNCTION paysplit_check_line_valid();

-- Append-only: history is never rewritten. Corrections are new compensating entries.
CREATE OR REPLACE FUNCTION paysplit_forbid_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Ledger tables are append-only; create a compensating entry instead';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER ledger_lines_immutable
  BEFORE UPDATE OR DELETE ON ledger_lines
  FOR EACH ROW EXECUTE FUNCTION paysplit_forbid_mutation();

CREATE TRIGGER journal_entries_immutable
  BEFORE UPDATE OR DELETE ON journal_entries
  FOR EACH ROW EXECUTE FUNCTION paysplit_forbid_mutation();
