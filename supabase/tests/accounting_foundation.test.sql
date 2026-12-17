-- BizPoint accounting foundation schema smoke tests (pgTAP)
-- Run after migrations in a disposable Supabase test database:
--   supabase test db
begin;
select plan(18);

select has_table('public','currencies','currency reference table exists');
select has_table('public','exchange_rates','exchange-rate history exists');
select has_table('public','accounting_periods','accounting periods exist');
select has_table('public','accounts','chart of accounts exists');
select has_table('public','journal_entries','journal entry headers exist');
select has_table('public','journal_entry_lines','journal entry lines exist');
select has_table('public','sales_documents','sales documents exist');
select has_table('public','sales_document_lines','sales lines exist');
select has_table('public','purchase_documents','purchase documents exist');
select has_table('public','purchase_document_lines','purchase lines exist');
select has_table('public','payments','payments exist');
select has_table('public','payment_allocations','payment allocations exist');
select has_table('public','cost_classifications','cost classifications exist');
select has_table('public','inventory_movements','inventory movement ledger exists');
select has_table('public','inventory_cost_layers','inventory cost layers exist');
select has_table('public','bills_of_materials','bills of materials exist');
select has_table('public','production_orders','production orders exist');
select has_table('public','projects','service projects exist');

select * from finish();
rollback;
