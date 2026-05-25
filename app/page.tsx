"use client";

import { useState, useRef, useEffect } from "react";
import { Play, Loader2, Plus, Trash2, Code2, Globe, FileUp, ChevronDown, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { JsonTree } from "./components/JsonTree";
import { ExportPanel, FieldMapping } from "./components/ExportPanel";
import { SavedDataPanel } from "./components/SavedDataPanel";

type KeyValue = { id: string; key: string; value: string };
type FormDataItem = { id: string; key: string; type: "text" | "file"; textValue: string; fileValue: File | null };
type Tab = "params" | "headers" | "body";
type Method = "GET" | "POST" | "PUT" | "DELETE" | "PATCH" | "HEAD";

export default function Home() {
  const [url, setUrl] = useState("");
  const [method, setMethod] = useState<Method>("GET");
  const [isMethodOpen, setIsMethodOpen] = useState(false);
  const methodRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<Tab>("params");
  const [rightTab, setRightTab] = useState<"response" | "export">("response");
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (methodRef.current && !methodRef.current.contains(event.target as Node)) {
        setIsMethodOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);
  
  const [params, setParams] = useState<KeyValue[]>([{ id: "1", key: "", value: "" }]);
  const [headers, setHeaders] = useState<KeyValue[]>([
    { id: "h1", key: "", value: "" }
  ]);
  const [bodyType, setBodyType] = useState<"raw" | "form-data">("raw");
  const [body, setBody] = useState("{\n  \n}");
  const [formDataList, setFormDataList] = useState<FormDataItem[]>([
    { id: "f1", key: "", type: "text", textValue: "", fileValue: null }
  ]);

  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<any>(null);
  const [requestId, setRequestId] = useState(0);

  // Mapping States
  const [basePath, setBasePath] = useState("$");
  const [arrayFilter, setArrayFilter] = useState("");
  const [tableName, setTableName] = useState("");
  const [exportFormat, setExportFormat] = useState<"json" | "sql" | "csv">("json");
  const [fields, setFields] = useState<FieldMapping[]>([
    { id: "1", newKey: "", path: "" }
  ]);
  const [currentHistoryId, setCurrentHistoryId] = useState<string | null>(null);

  // Auto-save mapping changes to history
  useEffect(() => {
    if (!currentHistoryId) return;

    const delayDebounceFn = setTimeout(() => {
      fetch('/api/history', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: currentHistoryId,
          basePath,
          arrayFilter,
          tableName,
          exportFormat,
          fields
        })
      }).catch(err => console.error("Failed to auto-save mapping properties:", err));
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [currentHistoryId, basePath, arrayFilter, tableName, exportFormat, fields]);

  const handleAddRow = (type: "params" | "headers" | "form-data") => {
    const newId = Math.random().toString();
    if (type === "params") setParams([...params, { id: newId, key: "", value: "" }]);
    if (type === "headers") setHeaders([...headers, { id: newId, key: "", value: "" }]);
    if (type === "form-data") setFormDataList([...formDataList, { id: newId, key: "", type: "text", textValue: "", fileValue: null }]);
  };

  const handleRemoveRow = (type: "params" | "headers" | "form-data", id: string) => {
    if (type === "params") setParams(params.filter((p) => p.id !== id));
    if (type === "headers") setHeaders(headers.filter((h) => h.id !== id));
    if (type === "form-data") setFormDataList(formDataList.filter((f) => f.id !== id));
  };

  const addHeaderPreset = (key: string, value: string) => {
    setHeaders((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.key === "" && last.value === "") {
        const newArr = [...prev];
        newArr[newArr.length - 1] = { ...last, key, value };
        return newArr;
      }
      return [...prev, { id: Math.random().toString(), key, value }];
    });
  };

  const handleUpdateRow = (type: "params" | "headers", id: string, field: "key" | "value", val: string) => {
    const updateFn = (list: KeyValue[]) =>
      list.map((item) => (item.id === id ? { ...item, [field]: val } : item));
    if (type === "params") setParams(updateFn(params));
    if (type === "headers") setHeaders(updateFn(headers));
  };

  const handleUpdateFormData = (id: string, updates: Partial<FormDataItem>) => {
    setFormDataList(formDataList.map(item => item.id === id ? { ...item, ...updates } : item));
  };

  const handleSend = async () => {
    if (!url) return;
    setLoading(true);

    try {
      const validParams = params.filter((p) => p.key.trim() !== "");
      let finalUrl = url;
      if (validParams.length > 0) {
        const urlObj = new URL(url.startsWith('http') ? url : `https://${url}`);
        validParams.forEach(p => urlObj.searchParams.append(p.key, p.value));
        finalUrl = urlObj.toString();
      }

      const validHeaders = headers.filter((h) => h.key.trim() !== "");
      const headersObj: Record<string, string> = {};
      validHeaders.forEach(h => {
        headersObj[h.key] = h.value;
      });

      let reqBody: BodyInit | null = null;
      let reqHeaders: Record<string, string> = {};

      if (method !== "GET" && method !== "HEAD") {
        if (bodyType === "form-data") {
          const fd = new FormData();
          fd.append("_url", finalUrl);
          fd.append("_method", method);
          fd.append("_headers", JSON.stringify(headersObj));
          
          formDataList.forEach(item => {
            if (item.key.trim() !== "") {
              if (item.type === "text") {
                fd.append(item.key, item.textValue);
              } else if (item.type === "file" && item.fileValue) {
                fd.append(item.key, item.fileValue);
              }
            }
          });
          reqBody = fd;
        } else {
          reqHeaders["Content-Type"] = "application/json";
          reqBody = JSON.stringify({
            url: finalUrl,
            method,
            headers: headersObj,
            body,
          });
        }
      } else {
        reqHeaders["Content-Type"] = "application/json";
        reqBody = JSON.stringify({
          url: finalUrl,
          method,
          headers: headersObj,
        });
      }

      const res = await fetch("/api/proxy", {
        method: "POST",
        headers: reqHeaders, // If FormData, browser sets Content-Type boundary automatically
        body: reqBody,
      });

      const data = await res.json();
      
      if (!res.ok) {
        setResponse({
          status: res.status,
          statusText: res.statusText,
          error: data.error || "Proxy request failed",
        });
      } else {
        setResponse(data);
      }
      
      const serializedFormData = formDataList.map(f => ({
        id: f.id, key: f.key, type: f.type, textValue: f.textValue, fileValue: null
      }));
      const historyData = {
        method, url, params, headers, bodyType,
        body: bodyType === "raw" ? body : undefined,
        formDataList: bodyType === "form-data" ? serializedFormData : undefined,
        response: data,
        basePath,
        arrayFilter,
        tableName,
        exportFormat,
        fields
      };
      const historyRes = await fetch('/api/history', { method: 'POST', body: JSON.stringify(historyData) });
      if (historyRes.ok) {
        const newItem = await historyRes.json();
        setCurrentHistoryId(newItem.id);
      }
      
      setRequestId(prev => prev + 1);
      setRightTab("response");
    } catch (err: any) {
      console.error(err);
      setResponse({ 
        status: 0, 
        statusText: "Network Error", 
        error: err.message || "Failed to fetch. Check console for details." 
      });
      
      const serializedFormData2 = formDataList.map(f => ({
        id: f.id, key: f.key, type: f.type, textValue: f.textValue, fileValue: null
      }));
      const errorHistoryData = {
        method, url, params, headers, bodyType,
        body: bodyType === "raw" ? body : undefined,
        formDataList: bodyType === "form-data" ? serializedFormData2 : undefined,
        response: { status: 0, error: err.message },
        basePath,
        arrayFilter,
        tableName,
        exportFormat,
        fields
      };
      const historyRes = await fetch('/api/history', { method: 'POST', body: JSON.stringify(errorHistoryData) });
      if (historyRes.ok) {
        const newItem = await historyRes.json();
        setCurrentHistoryId(newItem.id);
      }
    } finally {
      setLoading(false);
    }
  };

  const renderKeyValueEditor = (type: "params" | "headers", items: KeyValue[]) => (
    <div className="flex flex-col gap-2 w-full mt-4">
      {items.map((item) => (
        <div key={item.id} className="flex gap-2 items-center">
          <input
            type="text"
            placeholder="Key"
            value={item.key}
            onChange={(e) => handleUpdateRow(type, item.id, "key", e.target.value)}
            className="flex-1 bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5 text-sm focus:outline-none focus:border-zinc-500 transition-colors placeholder:text-zinc-600"
          />
          <input
            type="text"
            placeholder="Value"
            value={item.value}
            onChange={(e) => handleUpdateRow(type, item.id, "value", e.target.value)}
            className="flex-1 bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5 text-sm focus:outline-none focus:border-zinc-500 transition-colors placeholder:text-zinc-600"
          />
          <button
            onClick={() => handleRemoveRow(type, item.id)}
            className="p-2 text-zinc-500 hover:text-red-400 hover:bg-red-400/10 rounded transition-colors shrink-0"
          >
            <Trash2 size={16} />
          </button>
        </div>
      ))}
      <button
        onClick={() => handleAddRow(type)}
        className="flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white mr-auto mt-2 transition-colors px-2 py-1 rounded hover:bg-zinc-800"
      >
        <Plus size={16} /> Add {type === "params" ? "Parameter" : "Header"}
      </button>
      
      {type === "headers" && (
        <div className="flex items-center gap-2 mt-2 pt-2 border-t border-zinc-800/50">
          <span className="text-xs text-zinc-500 mr-1">Presets:</span>
          <button 
            onClick={() => addHeaderPreset("Accept", "application/json")} 
            disabled={items.some(h => h.key.toLowerCase() === "accept")}
            className="px-2 py-1 text-xs bg-zinc-900 border border-zinc-800 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-300 transition-colors shadow-sm disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-zinc-900 disabled:hover:text-zinc-400"
          >
            Accept: JSON
          </button>
          <button 
            onClick={() => addHeaderPreset("Content-Type", "application/json")} 
            disabled={items.some(h => h.key.toLowerCase() === "content-type")}
            className="px-2 py-1 text-xs bg-zinc-900 border border-zinc-800 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-300 transition-colors shadow-sm disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-zinc-900 disabled:hover:text-zinc-400"
          >
            Content-Type: JSON
          </button>
          <button 
            onClick={() => addHeaderPreset("Authorization", "Bearer ")} 
            disabled={items.some(h => h.key.toLowerCase() === "authorization")}
            className="px-2 py-1 text-xs bg-zinc-900 border border-zinc-800 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-300 transition-colors shadow-sm disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-zinc-900 disabled:hover:text-zinc-400"
          >
            Bearer Auth
          </button>
        </div>
      )}
    </div>
  );

  const renderFormDataEditor = () => (
    <div className="flex flex-col gap-2 w-full">
      {formDataList.map((item) => (
        <div key={item.id} className="flex gap-2 items-center">
          <input
            type="text"
            placeholder="Key"
            value={item.key}
            onChange={(e) => handleUpdateFormData(item.id, { key: e.target.value })}
            className="w-1/3 bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5 text-sm focus:outline-none focus:border-zinc-500 transition-colors placeholder:text-zinc-600"
          />
          <select
            value={item.type}
            onChange={(e) => handleUpdateFormData(item.id, { type: e.target.value as "text" | "file", textValue: "", fileValue: null })}
            className="w-24 bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-sm focus:outline-none focus:border-zinc-500 transition-colors text-zinc-300"
          >
            <option value="text">Text</option>
            <option value="file">File</option>
          </select>
          
          <div className="flex-1 flex items-center h-[34px]">
            {item.type === "text" ? (
              <input
                type="text"
                placeholder="Value"
                value={item.textValue}
                onChange={(e) => handleUpdateFormData(item.id, { textValue: e.target.value })}
                className="w-full h-full bg-zinc-900 border border-zinc-800 rounded px-3 text-sm focus:outline-none focus:border-zinc-500 transition-colors placeholder:text-zinc-600"
              />
            ) : (
              <div className="relative w-full h-full">
                <input
                  type="file"
                  onChange={(e) => handleUpdateFormData(item.id, { fileValue: e.target.files?.[0] || null })}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <div className="flex items-center w-full h-full bg-zinc-900 border border-zinc-800 rounded px-3 text-sm text-zinc-400 overflow-hidden text-ellipsis whitespace-nowrap">
                  {item.fileValue ? item.fileValue.name : <span className="flex items-center gap-2"><FileUp size={14}/> Choose a file...</span>}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={() => handleRemoveRow("form-data", item.id)}
            className="p-2 text-zinc-500 hover:text-red-400 hover:bg-red-400/10 rounded transition-colors shrink-0"
          >
            <Trash2 size={16} />
          </button>
        </div>
      ))}
      <button
        onClick={() => handleAddRow("form-data")}
        className="flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white mr-auto mt-2 transition-colors px-2 py-1 rounded hover:bg-zinc-800"
      >
        <Plus size={16} /> Add Form Data
      </button>
    </div>
  );

  const getMethodColor = (m: Method) => {
    switch (m) {
      case "GET": return "text-emerald-400 bg-emerald-400/10 border-emerald-400/20";
      case "POST": return "text-blue-400 bg-blue-400/10 border-blue-400/20";
      case "PUT": return "text-amber-400 bg-amber-400/10 border-amber-400/20";
      case "DELETE": return "text-red-400 bg-red-400/10 border-red-400/20";
      case "PATCH": return "text-purple-400 bg-purple-400/10 border-purple-400/20";
      default: return "text-zinc-400 bg-zinc-800 border-zinc-700";
    }
  };

  const getStatusColor = (status?: number) => {
    if (!status) return "text-zinc-400";
    if (status < 300) return "text-emerald-400";
    if (status < 400) return "text-blue-400";
    if (status < 500) return "text-amber-400";
    return "text-red-400";
  };

  return (
    <div className="flex flex-col h-screen bg-black text-white font-sans overflow-hidden">

      {/* Main Content */}
      <main className="flex flex-1 min-w-0 overflow-hidden flex-col lg:flex-row">
        
        {/* Left Panel: Request Configuration */}
        <section className="flex-1 flex flex-col min-h-0 border-r border-zinc-800 lg:max-w-xl xl:max-w-2xl bg-zinc-950">
          <div className="p-4 flex flex-col h-full">
            
            {/* URL Bar */}
            <div className="flex gap-2 shrink-0 mb-4 z-10 relative">
              <button
                onClick={() => setIsHistoryOpen(true)}
                className="flex items-center justify-center gap-2 px-3 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg text-zinc-400 hover:text-zinc-200 transition-colors"
                title="History"
              >
                <Clock size={18} />
              </button>
              <div className="relative shrink-0" ref={methodRef}>
                <button
                  onClick={() => setIsMethodOpen(!isMethodOpen)}
                  className={cn(
                    "flex items-center justify-between gap-1 px-3 py-2 rounded-lg font-semibold text-sm border focus:outline-none transition-colors cursor-pointer min-w-[100px] h-full",
                    getMethodColor(method)
                  )}
                >
                  {method}
                  <ChevronDown size={14} className={cn("transition-transform opacity-70", isMethodOpen && "rotate-180")} />
                </button>
                
                {isMethodOpen && (
                  <div className="absolute top-full left-0 mt-1.5 w-[120px] bg-zinc-900 border border-zinc-800 rounded-lg shadow-xl overflow-hidden py-1">
                    {(["GET", "POST", "PUT", "PATCH", "DELETE"] as Method[]).map((m) => (
                      <button
                        key={m}
                        onClick={() => {
                          setMethod(m);
                          setIsMethodOpen(false);
                        }}
                        className={cn(
                          "w-full text-left px-4 py-2 text-sm font-medium transition-colors hover:bg-zinc-800",
                          m === method ? getMethodColor(m).split(" ")[0] + " bg-zinc-800/50" : "text-zinc-400"
                        )}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="Enter URL or paste text"
                className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-4 focus:outline-none focus:border-indigo-500 transition-colors placeholder:text-zinc-600"
              />
              <button
                onClick={handleSend}
                disabled={loading || !url}
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 rounded-lg font-medium flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-500/20"
              >
                {loading ? <Loader2 size={18} className="animate-spin" /> : <Play size={18} className="fill-current" />}
                Send
              </button>
            </div>

            {/* Request Tabs */}
            <div className="flex flex-col flex-1 min-h-0">
              <div className="flex gap-6 border-b border-zinc-800 px-2 shrink-0">
                {(["params", "headers", "body"] as Tab[]).map((t) => (
                  <button
                    key={t}
                    onClick={() => setActiveTab(t)}
                    className={cn(
                      "pb-2 text-sm font-medium capitalize transition-colors relative",
                      activeTab === t ? "text-indigo-400" : "text-zinc-400 hover:text-zinc-200"
                    )}
                  >
                    {t}
                    {activeTab === t && (
                      <div className="absolute bottom-[-1px] left-0 right-0 h-0.5 bg-indigo-400 rounded-t-full" />
                    )}
                  </button>
                ))}
              </div>

              <div className="pt-4 flex-1 overflow-y-auto pr-2 custom-scrollbar">
                {activeTab === "params" && renderKeyValueEditor("params", params)}
                {activeTab === "headers" && renderKeyValueEditor("headers", headers)}
                {activeTab === "body" && (
                  <div className="flex flex-col h-full min-h-[200px]">
                    {method === "GET" || method === "HEAD" ? (
                      <div className="flex items-center justify-center h-32 text-zinc-500 bg-zinc-900/30 rounded-lg border border-dashed border-zinc-800 text-sm">
                        Body is not supported for {method} requests.
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-6 mb-4">
                          <button
                            onClick={() => setBodyType("raw")}
                            className={cn(
                              "flex items-center gap-2 text-sm transition-colors group",
                              bodyType === "raw" ? "text-indigo-300" : "text-zinc-400 hover:text-zinc-200"
                            )}
                          >
                            <div className={cn(
                              "w-4 h-4 rounded-full border flex items-center justify-center transition-colors",
                              bodyType === "raw" ? "border-indigo-500" : "border-zinc-600 group-hover:border-zinc-400"
                            )}>
                              {bodyType === "raw" && <div className="w-2 h-2 rounded-full bg-indigo-500" />}
                            </div>
                            Raw (JSON)
                          </button>
                          
                          <button
                            onClick={() => setBodyType("form-data")}
                            className={cn(
                              "flex items-center gap-2 text-sm transition-colors group",
                              bodyType === "form-data" ? "text-indigo-300" : "text-zinc-400 hover:text-zinc-200"
                            )}
                          >
                            <div className={cn(
                              "w-4 h-4 rounded-full border flex items-center justify-center transition-colors",
                              bodyType === "form-data" ? "border-indigo-500" : "border-zinc-600 group-hover:border-zinc-400"
                            )}>
                              {bodyType === "form-data" && <div className="w-2 h-2 rounded-full bg-indigo-500" />}
                            </div>
                            Form Data
                          </button>
                        </div>
                        
                        {bodyType === "raw" ? (
                          <textarea
                            value={body}
                            onChange={(e) => setBody(e.target.value)}
                            className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg p-4 font-mono text-sm focus:outline-none focus:border-indigo-500 transition-colors resize-none placeholder:text-zinc-600"
                            placeholder="Enter JSON body here..."
                          />
                        ) : (
                          renderFormDataEditor()
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

          </div>
        </section>

        {/* Right Panel: Response Viewer */}
        <section className="flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden bg-black">
          {response ? (
            <div className="flex flex-col h-full min-w-0">
              {/* Response Meta info */}
              <div className="px-4 sm:px-6 py-3 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3 bg-zinc-900/50 text-sm shrink-0 min-w-0">
                <div className="flex flex-wrap items-center gap-4 sm:gap-6 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-zinc-400">Status:</span>
                    <span className={cn("font-medium", getStatusColor(response.status))}>
                      {response.status} {response.statusText}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-zinc-400">Time:</span>
                    <span className="text-zinc-200 font-medium">{response.time} ms</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-zinc-400">Size:</span>
                    <span className="text-zinc-200 font-medium">
                      {response.size ? (response.size / 1024).toFixed(2) + " KB" : "-"}
                    </span>
                  </div>
                </div>

                {response.data && (
                  <div className="flex items-center bg-zinc-950 rounded-lg p-1 border border-zinc-800">
                    <button 
                      onClick={() => setRightTab("response")}
                      className={cn("px-3 py-1 rounded-md text-xs font-medium transition-colors", rightTab === "response" ? "bg-zinc-800 text-white shadow-sm" : "text-zinc-400 hover:text-zinc-200")}
                    >
                      Viewer
                    </button>
                    <button 
                      onClick={() => setRightTab("export")}
                      className={cn("px-3 py-1 rounded-md text-xs font-medium transition-colors", rightTab === "export" ? "bg-zinc-800 text-white shadow-sm" : "text-zinc-400 hover:text-zinc-200")}
                    >
                      Export
                    </button>
                  </div>
                )}
              </div>
              
              {/* Main Viewer Area */}
              {rightTab === "response" ? (
                <div className="flex-1 min-w-0 overflow-auto p-4 sm:p-6 custom-scrollbar bg-[#0d0d0d]">
                  {response.data ? (
                    <JsonTree data={response.data} />
                  ) : (
                    <div className="text-red-400 p-4 bg-red-400/10 rounded-lg border border-red-400/20 font-mono text-sm whitespace-pre-wrap">
                      {response.error || "No data received."}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex-1 min-w-0 overflow-hidden">
                  <ExportPanel
                    data={response.data}
                    basePath={basePath}
                    setBasePath={setBasePath}
                    arrayFilter={arrayFilter}
                    setArrayFilter={setArrayFilter}
                    tableName={tableName}
                    setTableName={setTableName}
                    exportFormat={exportFormat}
                    setExportFormat={setExportFormat}
                    fields={fields}
                    setFields={setFields}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-zinc-500 gap-4">
              <div className="w-16 h-16 rounded-2xl bg-zinc-900 flex items-center justify-center border border-zinc-800">
                <Code2 size={32} className="text-zinc-700" />
              </div>
              <p>Enter a URL and hit Send to get a response</p>
            </div>
          )}
        </section>
        
      </main>
      
      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #333;
          border-radius: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #555;
        }
      `}} />

      <SavedDataPanel 
        isOpen={isHistoryOpen} 
        onClose={() => setIsHistoryOpen(false)} 
        onSelect={(item) => {
          setUrl(item.url || "");
          setMethod(item.method || "GET");
          if (item.params) setParams(item.params);
          if (item.headers) setHeaders(item.headers);
          if (item.bodyType) setBodyType(item.bodyType);
          if (item.body) setBody(item.body);
          if (item.formDataList) setFormDataList(item.formDataList);
          
          // Restore mapping states or use defaults
          setBasePath(item.basePath ?? "$");
          setArrayFilter(item.arrayFilter ?? "");
          setTableName(item.tableName ?? "");
          setExportFormat(item.exportFormat ?? "json");
          setFields(item.fields ?? [{ id: "1", newKey: "", path: "" }]);
          
          setCurrentHistoryId(item.id || null);

          if (item.response) {
            setResponse(item.response);
            setRightTab("response");
          }
        }}
      />
    </div>
  );
}
