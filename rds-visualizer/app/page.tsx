'use client';

import { useState, useEffect } from 'react';
import { LayoutDashboard, Database, Layers, Play, Save, Code, CheckCircle, AlertCircle } from 'lucide-react';
import { clsx } from 'clsx';
import { Parser } from 'node-sql-parser';
import VisualBuilder from './components/VisualBuilder';

// Types
type QueryResult = {
  rows: any[];
  fields: { name: string, dataTypeID: number }[];
  rowCount: number;
  error?: string;
  executedSql?: string;
};

type SavedView = {
  id: string;
  name: string;
  sql: string;
};

export default function Home() {
  const [activeTab, setActiveTab] = useState<'query' | 'builder'>('query');
  const [sql, setSql] = useState('SELECT * FROM users;');
  const [result, setResult] = useState<QueryResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [savedViews, setSavedViews] = useState<SavedView[]>([
    { id: '1', name: 'All Users', sql: 'SELECT * FROM users' },
    { id: '2', name: 'Expensive Orders', sql: 'SELECT * FROM orders WHERE total_price > 100' }
  ]);

  // Validation State
  const [isValid, setIsValid] = useState<boolean | null>(true);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Live Syntax Validation
  useEffect(() => {
    const parser = new Parser();
    const timer = setTimeout(() => {
      if (!sql.trim()) {
        setIsValid(null);
        setValidationError(null);
        return;
      }

      try {
        // opt: { database: 'postgresql' } - node-sql-parser support
        parser.astify(sql, { database: 'postgresql' });
        setIsValid(true);
        setValidationError(null);
      } catch (err: any) {
        setIsValid(false);
        // Error message from parser is usually an object or string
        setValidationError(err.message || 'Syntax Error');
      }
    }, 500); // 500ms debounce

    return () => clearTimeout(timer);
  }, [sql]);


  // Execute SQL
  async function executeQuery(querySql: string) {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch('/api/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql: querySql }),
      });
      const data = await res.json();
      if (data.error) {
        setResult({ rows: [], fields: [], rowCount: 0, error: data.error });
      } else {
        setResult({ ...data, executedSql: querySql });
      }
    } catch (err) {
      setResult({ rows: [], fields: [], rowCount: 0, error: 'Network Error' });
    } finally {
      setLoading(false);
    }
  }

  // Save View
  function saveView() {
    const name = prompt('Enter name for this view:');
    if (name) {
      setSavedViews([...savedViews, { id: crypto.randomUUID(), name, sql }]);
    }
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-black text-gray-200 font-sans selection:bg-blue-500/30">
      {/* Sidebar */}
      <aside className="w-64 border-r border-white/10 flex flex-col p-4 gap-6 bg-white/[0.02]">
        <div className="flex items-center gap-3 px-2">
          <div className="p-2 bg-blue-600 rounded-lg shadow-[0_0_15px_rgba(37,99,235,0.5)]">
            <Database className="text-white w-5 h-5" />
          </div>
          <h1 className="text-lg font-bold tracking-tight text-white">RDS Visualizer</h1>
        </div>

        <nav className="flex flex-col gap-1">
          <button
            onClick={() => setActiveTab('query')}
            className={clsx(
              "flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition-all font-medium",
              activeTab === 'query' ? "bg-primary text-white shadow-lg shadow-blue-900/20" : "text-gray-400 hover:text-white hover:bg-white/5"
            )}
          >
            <Code size={18} />
            Query Editor
          </button>
          <button
            onClick={() => setActiveTab('builder')}
            className={clsx(
              "flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition-all font-medium",
              activeTab === 'builder' ? "bg-primary text-white shadow-lg shadow-blue-900/20" : "text-gray-400 hover:text-white hover:bg-white/5"
            )}
          >
            <Layers size={18} />
            Visual Builder
          </button>
        </nav>

        <div className="mt-4 flex-1 overflow-hidden flex flex-col">
          <h3 className="text-xs uppercase text-gray-500 font-bold px-4 mb-3 tracking-wider">Saved Views</h3>
          <div className="flex flex-col gap-1 overflow-y-auto flex-1 pr-2 custom-scrollbar">
            {savedViews.map(view => (
              <div key={view.id}
                onClick={() => { setSql(view.sql); setActiveTab('query'); }}
                className="group flex items-center justify-between px-4 py-2 text-sm text-gray-400 hover:text-white hover:bg-white/5 rounded-lg cursor-pointer transition-colors">
                <span className="truncate">{view.name}</span>
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10 pointer-events-none" />

        {/* Dynamic Content */}
        <div className="flex-1 flex flex-col overflow-hidden z-0">
          {activeTab === 'query' ? (
            <div className="flex h-full flex-col">
              {/* Toolbar */}
              <div className="h-16 border-b border-white/10 flex items-center justify-between px-6 bg-white/[0.02]">
                <div className="flex items-center gap-4">
                  <h2 className="text-sm font-medium text-gray-400">Query Editor</h2>

                  {/* Validation Indicator */}
                  {sql.trim() && (
                    <div className={clsx(
                      "flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium transition-all",
                      isValid ? "bg-green-500/10 text-green-400 border border-green-500/20" : "bg-red-500/10 text-red-400 border border-red-500/20"
                    )}>
                      {isValid ? <CheckCircle size={12} /> : <AlertCircle size={12} />}
                      {isValid ? "Valid Syntax" : "Invalid Syntax"}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <button onClick={saveView} className="btn bg-white/10 hover:bg-white/20 text-xs">
                    <Save size={16} /> Save View
                  </button>
                  <button onClick={() => executeQuery(sql)} className="btn btn-primary text-xs w-32" disabled={loading}>
                    <Play size={16} /> {loading ? 'Running...' : 'Run'}
                  </button>
                </div>
              </div>

              {/* Editor & Results Split */}
              <div className="flex-1 flex flex-col gap-0">
                <div className="h-1/2 relative group bg-[#0a0a0a]">
                  <textarea
                    value={sql}
                    onChange={(e) => setSql(e.target.value)}
                    className="w-full h-full bg-transparent border-none p-6 font-mono text-sm resize-none focus:outline-none text-blue-100 placeholder-white/20 leading-relaxed"
                    spellCheck={false}
                    placeholder="SELECT * FROM table..."
                  />

                  {/* Syntax Error Overlay */}
                  {!isValid && validationError && (
                    <div className="absolute bottom-4 left-4 right-4 bg-red-900/50 text-red-200 text-xs p-2 rounded border border-red-500/30 backdrop-blur-md">
                      Syntax Error: {validationError}
                    </div>
                  )}

                  <div className="absolute top-0 left-0 w-1 h-full bg-blue-600/50 opacity-0 group-focus-within:opacity-100 transition-opacity" />
                </div>

                {/* Results Handle */}
                <div className="h-1 bg-white/10 cursor-row-resize hover:bg-blue-500/50 transition-colors" />

                <div className="h-1/2 bg-[#050505] flex flex-col">
                  <div className="px-6 py-3 border-b border-white/10 flex items-center gap-2">
                    <span className="text-xs uppercase font-bold text-gray-500">Results</span>
                    {result && <span className="text-xs text-gray-600">({result.rowCount} rows)</span>}
                  </div>
                  <div className="flex-1 overflow-auto p-0">
                    {result?.error ? (
                      <div className="p-6 text-red-400 bg-red-500/5 m-4 rounded border border-red-500/20">
                        {result.error}
                      </div>
                    ) : result?.rows ? (
                      <table className="w-full text-left border-collapse text-sm">
                        <thead className="sticky top-0 bg-[#0a0a0a] z-10 shadow-sm">
                          <tr className="text-gray-400">
                            {result.fields.map(f => (
                              <th key={f.name} className="p-3 font-medium border-b border-white/10 whitespace-nowrap">{f.name}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {result.rows.map((row, i) => (
                            <tr key={i} className="border-b border-white/5 hover:bg-white/5 transition-colors group">
                              {result.fields.map(f => (
                                <td key={f.name} className="p-3 text-gray-300 group-hover:text-white truncate max-w-[200px]">
                                  {typeof row[f.name] === 'object' ? JSON.stringify(row[f.name]) : String(row[f.name])}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <div className="flex flex-col items-center justify-center h-full text-gray-600 gap-2">
                        <Database size={32} className="opacity-20" />
                        <p>Run a query to see results</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col">
              <VisualBuilder savedViews={savedViews} onExecute={executeQuery} loading={loading} />

              {/* Bottom results panel for Visual Builder output */}
              {result && (
                <div className="h-1/3 border-t border-white/10 bg-[#050505] flex flex-col z-20 shadow-[-10px_0_30px_rgba(0,0,0,0.5)]">
                  <div className="px-6 py-2 border-b border-white/10 flex items-center justify-between bg-white/[0.02]">
                    <div className="flex items-center gap-2">
                      <span className="text-xs uppercase font-bold text-green-500">Result Preview</span>
                      <span className="text-xs text-gray-600">({result.rowCount} rows)</span>
                    </div>
                    <button onClick={() => setResult(null)} className="text-gray-500 hover:text-white text-xs">Close</button>
                  </div>
                  <div className="flex-1 overflow-auto">
                    {result.error ? (
                      <div className="p-4 text-red-400">{result.error}</div>
                    ) : (
                      <table className="w-full text-left border-collapse text-sm">
                        <thead className="sticky top-0 bg-[#050505]">
                          <tr className="text-gray-400">
                            {result.fields.map(f => (
                              <th key={f.name} className="p-2 px-4 font-medium border-b border-white/10">{f.name}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {result.rows.map((row, i) => (
                            <tr key={i} className="border-b border-white/5 hover:bg-white/5">
                              {result.fields.map(f => (
                                <td key={f.name} className="p-2 px-4 text-gray-300 truncate max-w-[150px]">
                                  {typeof row[f.name] === 'object' ? JSON.stringify(row[f.name]) : String(row[f.name])}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
