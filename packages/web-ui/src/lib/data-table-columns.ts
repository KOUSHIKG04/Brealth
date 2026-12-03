import type { ColumnDef } from "@tanstack/react-table";
import type { DisplayTableRow } from "../types/dataTable";

export function createDisplayColumns(
  headers: readonly (readonly [string, string, number?, number?])[]
): ColumnDef<DisplayTableRow>[] {
  return headers.map(([id, header, size, minSize], index) => ({
    id,
    header,
    enableSorting: false,
    ...(size === undefined ? {} : { size }),
    ...(minSize === undefined ? {} : { minSize }),
    cell: ({ row }) => row.original.cells[index],
  }));
}
