import React from 'react';

export function CsvViewer({ data }: { data: any }) {
  const isArray = Array.isArray(data);
  const items = isArray ? data : [data];
  
  if (items.length === 0) {
    return <span className="text-zinc-500 text-sm">No data to display</span>;
  }

  const allKeys = new Set<string>();
  items.forEach((item: any) => {
    if (typeof item === 'object' && item !== null) {
      Object.keys(item).forEach(k => allKeys.add(k));
    }
  });

  const columns = Array.from(allKeys);
  if (columns.length === 0) {
    return <span className="text-zinc-500 text-sm">Invalid data format for CSV</span>;
  }

  return (
    <table className="w-full text-left text-sm text-zinc-300 border-collapse">
      <thead className="bg-zinc-800/50 text-zinc-400 sticky top-0 backdrop-blur-md">
        <tr>
          {columns.map(col => (
            <th key={col} className="px-4 py-2 border-b border-zinc-800 whitespace-nowrap font-medium">
              {col}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {items.map((item, i) => (
          <tr key={i} className="hover:bg-zinc-800/50 transition-colors border-b border-zinc-800/50 last:border-0">
            {columns.map(col => {
              const val = item[col];
              let displayVal = "";
              if (val !== null && val !== undefined) {
                if (typeof val === "object") displayVal = JSON.stringify(val);
                else displayVal = String(val);
              }
              return (
                <td key={col} className="px-4 py-2 whitespace-nowrap max-w-[300px] truncate" title={displayVal}>
                  {displayVal}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
