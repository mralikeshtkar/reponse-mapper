import React, { useEffect, useState } from 'react';
import { X, Trash2, Database } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

function getMethodColor(m: string) {
  switch (m) {
    case "GET": return "text-emerald-400 bg-emerald-400/10";
    case "POST": return "text-blue-400 bg-blue-400/10";
    case "PUT": return "text-amber-400 bg-amber-400/10";
    case "DELETE": return "text-red-400 bg-red-400/10";
    case "PATCH": return "text-purple-400 bg-purple-400/10";
    default: return "text-zinc-400 bg-zinc-800";
  }
}

export function SavedDataPanel({ isOpen, onClose, onSelect }: { isOpen: boolean, onClose: () => void, onSelect: (item: any) => void }) {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      fetch('/api/history')
        .then(r => r.json())
        .then(data => {
          setHistory(data);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }
  }, [isOpen]);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await fetch(`/api/history?id=${id}`, { method: 'DELETE' });
    setHistory(history.filter(h => h.id !== id));
  };

  const handleClear = async () => {
    if (!confirm("Are you sure you want to clear all history?")) return;
    await fetch(`/api/history`, { method: 'DELETE' });
    setHistory([]);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
        >
          {/* Backdrop */}
          <motion.div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />

          {/* Modal */}
          <motion.div
            className="relative w-full max-w-2xl h-[80vh] bg-zinc-950 border border-zinc-800 rounded-xl flex flex-col shadow-2xl overflow-hidden"
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            onClick={e => e.stopPropagation()}
          >
            <div className="p-4 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/50">
              <h2 className="text-lg font-semibold flex items-center gap-2 text-zinc-100">
                <Database size={18} className="text-indigo-400" />
                Saved History
              </h2>
              <div className="flex items-center gap-3">
                {history.length > 0 && (
                  <button onClick={handleClear} className="text-xs text-red-400 hover:text-red-300 transition-colors">Clear All</button>
                )}
                <button onClick={onClose} className="p-1 hover:bg-zinc-800 rounded-md text-zinc-400 transition-colors">
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-3 flex flex-col gap-3">
              {loading ? (
                <div className="text-center text-zinc-500 mt-10 text-sm">Loading history...</div>
              ) : history.length === 0 ? (
                <div className="text-center text-zinc-500 mt-10 text-sm">No history found.</div>
              ) : (
                history.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => { onSelect(item); onClose(); }}
                    className="p-3 bg-[#0a0a0a] border border-zinc-800 rounded-lg hover:border-indigo-500/50 cursor-pointer transition-all group shadow-sm hover:shadow-indigo-500/10"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex items-center gap-2">
                        <span className={cn("text-xs font-bold px-1.5 py-0.5 rounded", getMethodColor(item.method))}>{item.method}</span>
                        <span className="text-xs text-zinc-500">{new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <button 
                        onClick={(e) => handleDelete(item.id, e)}
                        className="text-zinc-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Delete record"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="text-sm text-zinc-300 truncate w-full font-mono" title={item.url}>
                      {item.url || <span className="text-zinc-600 italic">Empty URL</span>}
                    </div>
                    {item.response && (
                      <div className="mt-3 flex items-center gap-2">
                        <span className={cn("text-xs px-1.5 py-0.5 rounded font-medium", item.response.status < 400 ? "bg-emerald-400/10 text-emerald-400" : "bg-red-400/10 text-red-400")}>
                          {item.response.status}
                        </span>
                        {item.response.time && (
                          <span className="text-xs text-zinc-500 bg-zinc-900 px-1.5 py-0.5 rounded">{item.response.time} ms</span>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
