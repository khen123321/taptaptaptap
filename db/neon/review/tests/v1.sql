-- Synthetic isolated upgrade fixture, not the application baseline.
CREATE SCHEMA upgrade_test;
CREATE TABLE upgrade_test.products(id uuid PRIMARY KEY, price numeric NOT NULL, stock integer NOT NULL);
CREATE TABLE upgrade_test.sales(id uuid PRIMARY KEY, sale_number text UNIQUE, total numeric NOT NULL);
CREATE TABLE upgrade_test.payments(id uuid PRIMARY KEY, sale_id uuid REFERENCES upgrade_test.sales, amount numeric);
CREATE TABLE upgrade_test.ledger(id uuid PRIMARY KEY, product_id uuid REFERENCES upgrade_test.products, delta integer);
INSERT INTO upgrade_test.products VALUES ('00000000-0000-0000-0000-000000000001',899,8);
INSERT INTO upgrade_test.sales VALUES ('00000000-0000-0000-0000-000000000002','SYN-1',899);
INSERT INTO upgrade_test.payments VALUES ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000002',899);
INSERT INTO upgrade_test.ledger VALUES ('00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000001',-1);
