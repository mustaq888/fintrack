CREATE TABLE entries (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    booked_on date NOT NULL,
    kind varchar(7) NOT NULL CHECK (kind IN ('INCOME', 'EXPENSE')),
    category varchar(40) NOT NULL CHECK (length(trim(category)) > 0),
    memo varchar(160) NOT NULL CHECK (length(trim(memo)) > 0),
    amount numeric(12,2) NOT NULL CHECK (amount > 0)
);
CREATE INDEX entries_booked_on_id_idx ON entries (booked_on DESC, id DESC);
