-- Operational integrity fixes for accounting foundation v1.
-- Run after migrations 001-004.

-- The inventory movement location relationship uses a tenant-safe composite key.
alter table public.business_locations
  add constraint business_locations_id_workspace_uq unique(id,workspace_id);

-- Explicitly index the FK columns used by common accounting queries.
create index if not exists sales_documents_customer_workspace_idx
  on public.sales_documents(customer_id,workspace_id) where customer_id is not null;
create index if not exists purchase_documents_supplier_workspace_idx
  on public.purchase_documents(supplier_id,workspace_id) where supplier_id is not null;
create index if not exists journal_lines_entry_workspace_idx
  on public.journal_entry_lines(journal_entry_id,workspace_id);
create index if not exists inventory_movements_source_idx
  on public.inventory_movements(workspace_id,source_table,source_record_id)
  where source_record_id is not null;

-- Add tenant-safe composite FK for inventory location.
alter table public.inventory_movements
  drop constraint if exists inventory_movements_location_id_fkey;
alter table public.inventory_movements
  add constraint inventory_movements_location_workspace_fk
  foreign key(location_id,workspace_id)
  references public.business_locations(id,workspace_id);

-- A payment allocation must point to exactly one document, in the same workspace.
-- The CHECK constraint already enforces exactly one target; add an index for both paths.
create index if not exists payment_allocations_sales_doc_idx
  on public.payment_allocations(sales_document_id,workspace_id)
  where sales_document_id is not null;
create index if not exists payment_allocations_purchase_doc_idx
  on public.payment_allocations(purchase_document_id,workspace_id)
  where purchase_document_id is not null;
