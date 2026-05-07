"use client";

import * as React from "react";
import {
  ColumnDef,
  ColumnFiltersState,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";

import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DataTablePagination } from "./data-table-pagination";
import { DataTableViewOptions } from "./data-table-view-options";

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  searchPlaceholder?: string;
  searchKey?: string;
  meta?: Record<string, any>;
  onRowSelectionChange?: (selectedIds: any[]) => void;
  getRowId?: (row: TData, index: number) => string;
}

export function DataTable<TData, TValue>({
  columns,
  data = [],
  searchPlaceholder = "Search...",
  searchKey,
  meta,
  onRowSelectionChange,
  getRowId,
}: DataTableProps<TData, TValue>) {
  // Debug: log data to ensure it's being passed correctly
  React.useEffect(() => {
    console.log("DataTable data length:", data?.length);
    console.log("DataTable columns count:", columns?.length);
  }, [data, columns]);
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    [],
  );
  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = React.useState({});

  // Modifikasi getRowId untuk memastikan selalu mengembalikan string yang valid
  const getRowIdWithFallback:
    | ((row: TData, index: number) => string)
    | undefined = getRowId
    ? (row: TData, index: number) => {
        const id = getRowId(row, index);
        // Jika id tidak valid, gunakan index sebagai fallback
        return id && id !== "undefined" ? id : `row-${index}`;
      }
    : undefined;

  const table = useReactTable({
    data,
    columns,
    getRowId: getRowIdWithFallback,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: (updater) => {
      setRowSelection(updater);
      if (onRowSelectionChange) {
        // If it's a function updater, we need to handle it
        setTimeout(() => {
          const currentSelection =
            typeof updater === "function" ? updater(rowSelection) : updater;
          const selectedRootIds = Object.keys(currentSelection).filter(
            (key) => currentSelection[key],
          );
          // Use type casting or parsing if needed, but here we assume the IDs from getRowId are what we want
          onRowSelectionChange(selectedRootIds);
        }, 0);
      }
    },
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection,
    },
    meta,
  });

  return (
    <div className="space-y-4">
      {/* Search and View Options */}
      {searchKey && (
        <div className="flex items-center justify-between gap-2">
          <Input
            placeholder={searchPlaceholder}
            value={
              (table.getColumn(searchKey)?.getFilterValue() as string) ?? ""
            }
            onChange={(event) => {
              const value = event.target.value;
              table.getColumn(searchKey)?.setFilterValue(value);
            }}
            className="max-w-sm"
          />
          <DataTableViewOptions table={table} />
        </div>
      )}

      {/* Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  return (
                    <TableHead key={header.id} colSpan={header.colSpan}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows && table.getRowModel().rows.length > 0 ? (
              table.getRowModel().rows.map((row) => {
                // Memastikan key selalu unik dan terdefinisi
                const rowKey = row.id || `row-${row.index}`;
                return (
                  <TableRow
                    key={rowKey}
                    data-state={row.getIsSelected() && "selected"}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center"
                >
                  No results.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      <DataTablePagination table={table} />
    </div>
  );
}
