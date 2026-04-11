import React, { useState } from 'react';

interface TableProps<T> {
  data: T[];
  columns: { key: string; label: string }[];
  onDetails?: (item: T) => void;
  onEdit?: (item: T) => void;
  onDelete?: (id: any) => void;
  loading?: boolean;
}

const getNestedValue = (obj: any, path: string) => {
  return path.split('.').reduce((current, key) => current?.[key], obj);
};

const Table = <T extends { id: any }>({ data, columns, onEdit, onDelete, onDetails, loading }: TableProps<T>) => {
  if (loading) return <div className="p-4">Loading...</div>;

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full">
        <thead className="bg-slate-50 border-b border-slate-200">
          <tr>
            {columns.map((col) => (
              <th key={col.key} className="px-4 py-3 text-left text-sm font-semibold">
                {col.label}
              </th>
            ))}
            {(onDetails || onEdit || onDelete) && <th className="px-4 py-3 text-left text-sm font-semibold">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {data.map((item) => (
            <tr key={item.id} className="border-b border-slate-100 hover:bg-slate-50">
              {columns.map((col) => (
                <td key={col.key} className="px-4 py-3 text-sm">
                  {String(getNestedValue(item, col.key) || '-')}
                </td>
              ))}
              {(onDetails || onEdit || onDelete) && (
                <td className="px-4 py-3 text-sm space-x-2">
                  {onDetails && (
                    <button
                      onClick={() => onDetails(item)}
                      className="rounded bg-slate-200 px-2 py-1 text-slate-700 hover:bg-slate-300"
                    >
                      Details
                    </button>
                  )}
                  {onEdit && (
                    <button
                      onClick={() => onEdit(item)}
                      className="rounded bg-blue-100 px-2 py-1 text-blue-700 hover:bg-blue-200"
                    >
                      Edit
                    </button>
                  )}
                  {onDelete && (
                    <button
                      onClick={() => onDelete(item.id)}
                      className="rounded bg-red-100 px-2 py-1 text-red-700 hover:bg-red-200"
                    >
                      Delete
                    </button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {data.length === 0 && <div className="p-4 text-center text-slate-500">No data found</div>}
    </div>
  );
};

export default Table;
