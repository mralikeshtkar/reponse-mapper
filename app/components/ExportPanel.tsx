"use client";

import React, { useState, useMemo } from "react";
import { Plus, Trash2, Download, Copy, Check, Database, Code2, Table } from "lucide-react";
import { cn } from "@/lib/utils";
import { JsonTree } from "./JsonTree";
import { SqlViewer } from "./SqlViewer";
import { CsvViewer } from "./CsvViewer";

function evaluatePath(obj: any, path: string): any {
  if (!path || path === "$" || path === "") return obj;
  
  const normalizedPath = path.replace(/^\$\.?/, "").replace(/\[(\w+)\]/g, '.$1');
  if (!normalizedPath) return obj;

  const parts = normalizedPath.split(".");
  let current = obj;
  for (const part of parts) {
    if (current === null || current === undefined) return undefined;
    current = current[part];
  }
  return current;
}

function parseIndices(filterStr: string): Set<number> {
  const indices = new Set<number>();
  const parts = filterStr.split(",");
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (trimmed.includes("-")) {
      const [startStr, endStr] = trimmed.split("-");
      const start = parseInt(startStr, 10);
      const end = parseInt(endStr, 10);
      if (!isNaN(start) && !isNaN(end) && start <= end) {
        for (let i = start; i <= end; i++) indices.add(i);
      }
    } else {
      const num = parseInt(trimmed, 10);
      if (!isNaN(num)) indices.add(num);
    }
  }
  return indices;
}

function resolveDefaultValue(def: string): any {
  if (!def) return def;
  const trimmed = def.trim();
  if (trimmed === "{{now}}") {
    return new Date().toISOString();
  }
  if (trimmed === "{{timestamp}}") {
    return Date.now();
  }
  if (trimmed === "{{uuid}}") {
    if (typeof window !== "undefined" && window.crypto && window.crypto.randomUUID) {
      return window.crypto.randomUUID();
    }
    return Math.random().toString(36).substring(2, 15);
  }
  
  // Parse boolean
  if (trimmed.toLowerCase() === "true") return true;
  if (trimmed.toLowerCase() === "false") return false;
  
  // Parse number
  if (!isNaN(Number(trimmed)) && trimmed !== "") {
    return Number(trimmed);
  }
  
  // Strip quotes if wrapped
  if ((trimmed.startsWith("'") && trimmed.endsWith("'")) || 
      (trimmed.startsWith('"') && trimmed.endsWith('"'))) {
    return trimmed.slice(1, -1);
  }
  
  return def;
}

export type FieldMapping = { id: string; newKey: string; path: string; defaultValue?: string };

type ExportPanelProps = {
  data: any;
  basePath: string;
  setBasePath: (val: string) => void;
  arrayFilter: string;
  setArrayFilter: (val: string) => void;
  tableName: string;
  setTableName: (val: string) => void;
  exportFormat: "json" | "sql" | "csv";
  setExportFormat: (val: "json" | "sql" | "csv") => void;
  fields: FieldMapping[];
  setFields: React.Dispatch<React.SetStateAction<FieldMapping[]>>;
};

export function ExportPanel({
  data,
  basePath,
  setBasePath,
  arrayFilter,
  setArrayFilter,
  tableName,
  setTableName,
  exportFormat,
  setExportFormat,
  fields,
  setFields
}: ExportPanelProps) {
  const [copied, setCopied] = useState(false);

  const addField = () => {
    setFields([...fields, { id: Math.random().toString(), newKey: "", path: "", defaultValue: "" }]);
  };

  const removeField = (id: string) => {
    setFields(fields.filter(f => f.id !== id));
  };

  const updateField = (id: string, key: "newKey" | "path" | "defaultValue", val: string) => {
    setFields(fields.map(f => f.id === id ? { ...f, [key]: val } : f));
  };

  const exportData = useMemo(() => {
    if (!data) return null;
    try {
      const baseObj = evaluatePath(data, basePath);
      if (baseObj === undefined) return null;

      const validFields = fields.filter(f => f.newKey.trim() !== "" || f.path.trim() !== "");
      if (validFields.length === 0) return baseObj;

      if (Array.isArray(baseObj)) {
        let filteredArray = baseObj;
        if (arrayFilter.trim() !== "") {
          const allowedIndices = parseIndices(arrayFilter);
          if (allowedIndices.size > 0) {
            filteredArray = baseObj.filter((_, index) => allowedIndices.has(index));
          }
        }

        return filteredArray.map(item => {
          const mappedObj: Record<string, any> = {};
          validFields.forEach(f => {
            const key = f.newKey.trim() || f.path.trim().split(".").pop() || "unknown";
            let val = f.path.trim() !== "" ? evaluatePath(item, f.path) : undefined;
            if (val === undefined || val === null || val === "") {
              if (f.defaultValue !== undefined && f.defaultValue !== "") {
                val = resolveDefaultValue(f.defaultValue);
              }
            }
            mappedObj[key] = val;
          });
          return mappedObj;
        });
      } else if (typeof baseObj === "object" && baseObj !== null) {
        const mappedObj: Record<string, any> = {};
        validFields.forEach(f => {
          const key = f.newKey.trim() || f.path.trim().split(".").pop() || "unknown";
          let val = f.path.trim() !== "" ? evaluatePath(baseObj, f.path) : undefined;
          if (val === undefined || val === null || val === "") {
            if (f.defaultValue !== undefined && f.defaultValue !== "") {
              val = resolveDefaultValue(f.defaultValue);
            }
          }
          mappedObj[key] = val;
        });
        return mappedObj;
      }
      return baseObj;
    } catch (e) {
      return { error: "Invalid path evaluation" };
    }
  }, [data, basePath, fields, arrayFilter]);

  const sqlString = useMemo(() => {
    if (!exportData) return "";
    
    const isArray = Array.isArray(exportData);
    const items = isArray ? exportData : [exportData];
    
    if (items.length === 0) {
      return "-- No data to export";
    }

    const allKeys = new Set<string>();
    items.forEach((item: any) => {
      if (typeof item === 'object' && item !== null) {
        Object.keys(item).forEach(k => allKeys.add(k));
      }
    });

    const columns = Array.from(allKeys);
    if (columns.length === 0) {
      return "-- Invalid data format for SQL";
    }

    const sqlColumns = columns.map(c => `"${c}"`).join(", ");
    
    const values = items.map((item: any) => {
      const rowVals = columns.map(col => {
        const val = item[col];
        if (val === null || val === undefined) return "NULL";
        if (typeof val === "number" || typeof val === "boolean") return val.toString();
        
        const strVal = typeof val === "object" ? JSON.stringify(val) : String(val);
        const trimmedUpper = strVal.trim().toUpperCase();
        if (
          trimmedUpper === "NOW()" ||
          trimmedUpper === "CURRENT_TIMESTAMP" ||
          trimmedUpper === "CURRENT_DATE" ||
          trimmedUpper === "CURRENT_TIME"
        ) {
          return trimmedUpper;
        }

        const escapedStr = strVal.replace(/'/g, "''");
        return `'${escapedStr}'`;
      });
      return `(${rowVals.join(", ")})`;
    });

    const sqlString = `INSERT INTO "${tableName.trim() || "table_name"}" (${sqlColumns}) VALUES\n${values.join(",\n")};`;
    return sqlString;
  }, [exportData, tableName]);

  const csvString = useMemo(() => {
    if (!exportData) return "";
    
    const isArray = Array.isArray(exportData);
    const items = isArray ? exportData : [exportData];
    
    if (items.length === 0) {
      return "No data to export";
    }

    const allKeys = new Set<string>();
    items.forEach((item: any) => {
      if (typeof item === 'object' && item !== null) {
        Object.keys(item).forEach(k => allKeys.add(k));
      }
    });

    const columns = Array.from(allKeys);
    if (columns.length === 0) {
      return "Invalid data format for CSV";
    }

    const header = columns.map(c => `"${c.replace(/"/g, '""')}"`).join(",");
    
    const rows = items.map((item: any) => {
      return columns.map(col => {
        const val = item[col];
        if (val === null || val === undefined) return "";
        if (typeof val === "object") return `"${JSON.stringify(val).replace(/"/g, '""')}"`;
        const strVal = String(val);
        if (/[",\n\r]/.test(strVal)) {
          return `"${strVal.replace(/"/g, '""')}"`;
        }
        return strVal;
      }).join(",");
    });

    return [header, ...rows].join("\n");
  }, [exportData]);

  const handleCopy = () => {
    let content = "";
    if (exportFormat === "json") content = JSON.stringify(exportData, null, 2);
    else if (exportFormat === "sql") content = sqlString;
    else content = csvString;
    
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    let content, filename, type;
    if (exportFormat === "json") {
      content = JSON.stringify(exportData, null, 2);
      filename = "export.json";
      type = "application/json";
    } else if (exportFormat === "sql") {
      content = sqlString;
      const finalTableName = tableName.trim() || "export";
      filename = `${finalTableName}.sql`;
      type = "text/plain";
    } else {
      content = csvString;
      filename = "export.csv";
      type = "text/csv";
    }

    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col h-full min-w-0 overflow-hidden bg-[#0d0d0d] text-zinc-300">
      <div className="p-4 sm:p-6 flex flex-col gap-6 flex-1 min-w-0 overflow-y-auto overflow-x-hidden custom-scrollbar">
        
        {/* Base Path Configuration */}
        <div className="flex flex-col gap-2 min-w-0">
          <label className="text-sm font-medium text-zinc-400">Base Element Path</label>
          <div className="flex min-w-0 w-full">
            <input
              type="text"
              value={basePath}
              onChange={(e) => setBasePath(e.target.value)}
              placeholder="e.g. $.data.users"
              className="flex-1 min-w-0 bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-indigo-500 transition-colors font-mono"
            />
          </div>
          <p className="text-xs text-zinc-500">
            Use $ for the root object. If the path points to an array, the export will map each item in the array.
          </p>
        </div>

        {/* Array Filter */}
        <div className="flex flex-col gap-2 min-w-0">
          <label className="text-sm font-medium text-zinc-400">Filter Array Indices (Optional)</label>
          <div className="flex min-w-0 w-full">
            <input
              type="text"
              value={arrayFilter}
              onChange={(e) => setArrayFilter(e.target.value)}
              placeholder="e.g. 0, 1, 5 or 0-3"
              className="flex-1 min-w-0 bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-indigo-500 transition-colors font-mono"
            />
          </div>
          <p className="text-xs text-zinc-500">
            Filter the exported array to specific items. Accepts comma-separated numbers and ranges (e.g., &quot;0, 2, 4-6&quot;).
          </p>
        </div>

        {/* Fields Mapping */}
        <div className="flex flex-col gap-2 min-w-0">
          <label className="text-sm font-medium text-zinc-400">Map Properties</label>
          
          <div className="flex flex-col gap-2 border border-zinc-800 rounded-lg bg-zinc-950 p-4 min-w-0 overflow-hidden">
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_2.25rem] gap-2 mb-2 text-xs font-semibold text-zinc-500 uppercase tracking-wider px-1">
              <span className="truncate">Source Path</span>
              <span className="truncate">Default / Placeholder</span>
              <span className="truncate">New Key Name</span>
              <span />
            </div>
            
            {fields.map((f) => (
              <div key={f.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_2.25rem] gap-2 items-center">
                <input
                  type="text"
                  placeholder="e.g. user.name"
                  value={f.path}
                  onChange={(e) => updateField(f.id, "path", e.target.value)}
                  className="flex-1 min-w-0 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-indigo-500 transition-colors font-mono"
                />
                <input
                  type="text"
                  placeholder="e.g. 'Guest' or {{now}}"
                  value={f.defaultValue || ""}
                  onChange={(e) => updateField(f.id, "defaultValue", e.target.value)}
                  className="flex-1 min-w-0 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-indigo-500 transition-colors font-mono"
                />
                <input
                  type="text"
                  placeholder="e.g. fullName"
                  value={f.newKey}
                  onChange={(e) => updateField(f.id, "newKey", e.target.value)}
                  className="flex-1 min-w-0 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-indigo-500 transition-colors font-mono"
                />
                <button
                  onClick={() => removeField(f.id)}
                  className="p-2 text-zinc-500 hover:text-red-400 hover:bg-red-400/10 rounded transition-colors shrink-0"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}

            <button
              onClick={addField}
              className="flex items-center gap-1.5 text-sm text-indigo-400 hover:text-indigo-300 mr-auto mt-2 transition-colors px-2 py-1 rounded hover:bg-indigo-400/10"
            >
              <Plus size={16} /> Add Field
            </button>
          </div>
          <p className="text-xs text-zinc-500 mt-1 px-1">
            Tip: Leave Source Path empty to generate static/computed fields. Placeholders supported: <code>{"{{now}}"}</code> (ISO date), <code>{"{{timestamp}}"}</code> (Unix time), <code>{"{{uuid}}"}</code> (UUID).
          </p>
        </div>

        {/* Preview */}
        <div className="flex flex-col gap-2 flex-1 min-h-[250px] min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3 min-w-0">
            <div className="flex items-center gap-4">
              <label className="text-sm font-medium text-zinc-400">Export Preview</label>
              
              <div className="flex bg-zinc-950 border border-zinc-800 rounded-lg overflow-hidden">
                <button
                  onClick={() => setExportFormat("json")}
                  className={cn("flex items-center gap-1.5 px-3 py-1 text-xs font-medium transition-colors", exportFormat === "json" ? "bg-zinc-800 text-white" : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900")}
                >
                  <Code2 size={12} /> JSON
                </button>
                <button
                  onClick={() => setExportFormat("sql")}
                  className={cn("flex items-center gap-1.5 px-3 py-1 text-xs font-medium transition-colors border-l border-zinc-800", exportFormat === "sql" ? "bg-zinc-800 text-white" : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900")}
                >
                  <Database size={12} /> SQL
                </button>
                <button
                  onClick={() => setExportFormat("csv")}
                  className={cn("flex items-center gap-1.5 px-3 py-1 text-xs font-medium transition-colors border-l border-zinc-800", exportFormat === "csv" ? "bg-zinc-800 text-white" : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900")}
                >
                  <Table size={12} /> CSV
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 items-center shrink-0">
              {exportFormat === "sql" && (
                <input
                  type="text"
                  value={tableName}
                  onChange={(e) => setTableName(e.target.value)}
                  placeholder="Table name"
                  className="w-32 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-indigo-500 transition-colors font-mono"
                />
              )}
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-sm rounded-lg transition-colors text-white"
              >
                {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                onClick={handleDownload}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-sm rounded-lg transition-colors text-white shadow-lg shadow-indigo-500/20"
              >
                <Download size={14} />
                Download {exportFormat.toUpperCase()}
              </button>
            </div>
          </div>
          <div className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg overflow-auto custom-scrollbar relative group">
            {exportFormat === "json" ? (
              exportData ? (
                <div className="p-4 min-h-full"><JsonTree data={exportData} /></div>
              ) : (
                <div className="p-4"><span className="text-zinc-500 text-sm">No data to display</span></div>
              )
            ) : exportFormat === "sql" ? (
              <div className="p-4"><SqlViewer sql={sqlString} /></div>
            ) : (
              <CsvViewer data={exportData} />
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
