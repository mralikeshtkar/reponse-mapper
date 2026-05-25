"use client";

import { useState } from "react";
import { ChevronRight, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

type JsonTreeProps = {
  data: any;
  level?: number;
  isLast?: boolean;
};

export function JsonTree({ data, level = 0, isLast = true }: JsonTreeProps) {
  const [isExpanded, setIsExpanded] = useState(level < 3);

  const isObject = data !== null && typeof data === "object";
  const isArray = Array.isArray(data);

  if (!isObject) {
    let valueElement;
    if (typeof data === "string") {
      valueElement = <span className="text-green-500">"{data}"</span>;
    } else if (typeof data === "number") {
      valueElement = <span className="text-blue-500">{data}</span>;
    } else if (typeof data === "boolean") {
      valueElement = <span className="text-orange-500">{data ? "true" : "false"}</span>;
    } else if (data === null) {
      valueElement = <span className="text-gray-500 font-bold">null</span>;
    } else {
      valueElement = <span>{String(data)}</span>;
    }

    return (
      <span className="font-mono text-sm">
        {valueElement}
        {!isLast && <span className="text-zinc-500">,</span>}
      </span>
    );
  }

  const keys = Object.keys(data);
  const isEmpty = keys.length === 0;

  if (isEmpty) {
    return (
      <span className="font-mono text-sm text-zinc-400">
        {isArray ? "[]" : "{}"}
        {!isLast && <span className="text-zinc-500">,</span>}
      </span>
    );
  }

  return (
    <div className="font-mono text-sm flex flex-col">
      <div 
        className="flex items-center cursor-pointer select-none hover:bg-zinc-800/50 rounded px-1 -ml-1 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <span className="w-4 flex items-center justify-center mr-1 text-zinc-500">
          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </span>
        <span className="text-zinc-400">{isArray ? "[" : "{"}</span>
        {!isExpanded && (
          <>
            <span className="text-zinc-500 mx-2">... {keys.length} items</span>
            <span className="text-zinc-400">{isArray ? "]" : "}"}</span>
            {!isLast && <span className="text-zinc-500">,</span>}
          </>
        )}
      </div>

      {isExpanded && (
        <div className="pl-6 border-l border-zinc-800/60 ml-1.5 flex flex-col py-0.5">
          {keys.map((key, index) => {
            const isLastItem = index === keys.length - 1;
            return (
              <div key={key} className="flex flex-row py-0.5">
                {!isArray && (
                  <span className="text-purple-400 mr-2 shrink-0 flex">
                    "{key}":
                  </span>
                )}
                <div className="flex-1">
                  <JsonTree data={data[key as keyof typeof data]} level={level + 1} isLast={isLastItem} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isExpanded && (
        <div className="ml-5">
          <span className="text-zinc-400">{isArray ? "]" : "}"}</span>
          {!isLast && <span className="text-zinc-500">,</span>}
        </div>
      )}
    </div>
  );
}
