import React from 'react';

const tokenize = (sql: string) => {
  const tokens = [];
  
  // Regex to match our specific tokens: Identifiers, Strings, Keywords, Numbers, Punctuation, Whitespace
  const regex = /(".*?"|'.*?'|\bINSERT\b|\bINTO\b|\bVALUES\b|\bNULL\b|\b\d+\b|[\(\),;]|\s+)/g;
  
  let match;
  let lastIndex = 0;
  
  while ((match = regex.exec(sql)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: sql.substring(lastIndex, match.index) });
    }
    
    const val = match[0];
    if (val.startsWith('"')) {
      tokens.push({ type: 'identifier', value: val });
    } else if (val.startsWith("'")) {
      tokens.push({ type: 'string', value: val });
    } else if (['INSERT', 'INTO', 'VALUES', 'NULL'].includes(val)) {
      tokens.push({ type: 'keyword', value: val });
    } else if (/^\d+$/.test(val)) {
      tokens.push({ type: 'number', value: val });
    } else if (/^[\(\),;]$/.test(val)) {
      tokens.push({ type: 'punctuation', value: val });
    } else {
      tokens.push({ type: 'text', value: val });
    }
    
    lastIndex = regex.lastIndex;
  }
  
  if (lastIndex < sql.length) {
    tokens.push({ type: 'text', value: sql.substring(lastIndex) });
  }
  
  return tokens;
};

export function SqlViewer({ sql }: { sql: string }) {
  const tokens = tokenize(sql);
  
  return (
    <pre className="text-sm font-mono whitespace-pre-wrap break-words">
      {tokens.map((t, i) => {
        let colorClass = "text-zinc-300";
        if (t.type === 'keyword') colorClass = "text-indigo-400 font-semibold";
        if (t.type === 'identifier') colorClass = "text-sky-300";
        if (t.type === 'string') colorClass = "text-emerald-400";
        if (t.type === 'number') colorClass = "text-amber-400";
        if (t.type === 'punctuation') colorClass = "text-zinc-500";
        
        return <span key={i} className={colorClass}>{t.value}</span>;
      })}
    </pre>
  );
}
