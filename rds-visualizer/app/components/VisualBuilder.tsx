import React, { useCallback, useState, useEffect } from 'react';
import ReactFlow, {
    addEdge,
    Background,
    Controls,
    Connection,
    Edge,
    Node,
    useNodesState,
    useEdgesState,
    Handle,
    Position
} from 'reactflow';
import 'reactflow/dist/style.css';
import { Play, Plus, Eye } from 'lucide-react';

// --- Custom Nodes ---
const TableNode = ({ data }: { data: { label: string } }) => {
    return (
        <div className="glass-panel px-4 py-3 rounded-lg min-w-[150px] shadow-lg border-l-4 border-l-blue-500">
            <div className="text-xs text-gray-400 font-bold uppercase mb-1">View</div>
            <div className="text-sm font-medium text-white">{data.label}</div>
            <Handle type="source" position={Position.Right} className="w-3 h-3 bg-blue-500 rounded-full" />
        </div>
    );
};

const OperationNode = ({ data }: { data: { label: string, updateOp: (op: string) => void } }) => {
    return (
        <div className="glass-panel px-4 py-3 rounded-lg min-w-[120px] shadow-lg border-l-4 border-l-emerald-500 bg-emerald-900/20">
            <div className="text-xs text-emerald-400 font-bold uppercase mb-1">Operation</div>
            <select
                className="bg-black/40 border border-white/10 rounded px-2 py-1 text-xs text-white w-full"
                value={data.label}
                onChange={(e) => data.updateOp(e.target.value)}
            >
                <option value="UNION">UNION</option>
                <option value="UNION ALL">UNION ALL</option>
                <option value="INTERSECT">INTERSECT</option>
                <option value="EXCEPT">EXCEPT</option>
            </select>
            <Handle type="target" position={Position.Left} className="w-3 h-3 bg-emerald-500 rounded-full" />
            <Handle type="source" position={Position.Right} className="w-3 h-3 bg-emerald-500 rounded-full" />
        </div>
    );
};

const nodeTypes = {
    tableNode: TableNode,
    operationNode: OperationNode,
};

// --- Main Component ---

type Props = {
    savedViews: { id: string, name: string, sql: string }[];
    onExecute: (sql: string) => void;
    loading: boolean;
};

export default function VisualBuilder({ savedViews, onExecute, loading }: Props) {
    const [nodes, setNodes, onNodesChange] = useNodesState([]);
    const [edges, setEdges, onEdgesChange] = useEdgesState([]);
    const [generatedSql, setGeneratedSql] = useState('');

    const onConnect = useCallback((params: Connection) => setEdges((eds) => addEdge(params, eds)), [setEdges]);

    // Recalculate SQL whenever nodes or edges change
    useEffect(() => {
        // Naive logic to build SQL from graph
        const opNodes = nodes.filter(n => n.type === 'operationNode');
        if (opNodes.length === 0) {
            setGeneratedSql('-- Add an operation node to combine views');
            return;
        }

        const mainOp = opNodes[0];
        const incomingEdges = edges.filter(e => e.target === mainOp.id);
        const sourceNodes = incomingEdges.map(e => nodes.find(n => n.id === e.source)).filter(Boolean);

        if (sourceNodes.length < 2) {
            setGeneratedSql(`-- Connect at least two views to the ${mainOp.data.label} operation`);
            return;
        }

        const subqueries = sourceNodes.map(n => {
            // Indent for readability
            const indentedSql = n?.data.sql.replace(/\n/g, '\n  ');
            return `(\n  ${indentedSql?.replace(/;$/, '')}\n)`;
        });

        const finalSql = subqueries.join(`\n${mainOp.data.label}\n`);
        setGeneratedSql(finalSql);

    }, [nodes, edges]);


    const addViewNode = (view: { id: string, name: string, sql: string }) => {
        const newNode: Node = {
            id: `view-${view.id}-${Date.now()}`,
            type: 'tableNode',
            position: { x: 100, y: Math.random() * 400 },
            data: { label: view.name, sql: view.sql },
        };
        setNodes((nds) => [...nds, newNode]);
    };

    const addOperationNode = () => {
        const id = `op-${Date.now()}`;
        const newNode: Node = {
            id,
            type: 'operationNode',
            position: { x: 400, y: 200 },
            data: {
                label: 'UNION',
                updateOp: (newOp: string) => {
                    setNodes((nds) => nds.map((n) => {
                        if (n.id === id) {
                            return { ...n, data: { ...n.data, label: newOp } };
                        }
                        return n;
                    }));
                }
            },
        };
        setNodes((nds) => [...nds, newNode]);
    };

    const handleRun = () => {
        if (!generatedSql || generatedSql.startsWith('--')) {
            alert("Please build a valid flow first.");
            return;
        }
        onExecute(generatedSql);
    };

    return (
        <div className="flex h-full w-full">
            {/* Sidebar / Toolbox */}
            <div className="w-48 glass-panel border-r-0 rounded-l-xl flex flex-col p-4 gap-4 z-10 shrink-0">
                <h3 className="text-xs font-bold text-gray-500 uppercase">Tools</h3>
                <button onClick={addOperationNode} className="btn bg-emerald-600/20 text-emerald-400 border border-emerald-500/50 hover:bg-emerald-600/30 text-xs w-full justify-start">
                    <Plus size={14} /> Add Operation
                </button>

                <h3 className="text-xs font-bold text-gray-500 uppercase mt-4">Saved Views</h3>
                <div className="flex flex-col gap-2 overflow-y-auto">
                    {savedViews.map(view => (
                        <button
                            key={view.id}
                            onClick={() => addViewNode(view)}
                            className="px-3 py-2 text-xs text-left text-gray-300 bg-white/5 hover:bg-white/10 rounded truncate border border-white/5 transition-colors"
                        >
                            {view.name}
                        </button>
                    ))}
                    {savedViews.length === 0 && <span className="text-xs text-gray-600 italic">No views</span>}
                </div>
            </div>

            {/* Canvas */}
            <div className="flex-1 h-full relative bg-black/20">
                <ReactFlow
                    nodes={nodes}
                    edges={edges}
                    onNodesChange={onNodesChange}
                    onEdgesChange={onEdgesChange}
                    onConnect={onConnect}
                    nodeTypes={nodeTypes}
                    fitView
                >
                    <Background color="#333" gap={16} />
                    <Controls className="bg-white/10 border-white/10 fill-white" />
                </ReactFlow>

                <div className="absolute top-4 right-4 z-10">
                    <button onClick={handleRun} disabled={loading} className="btn btn-primary shadow-xl">
                        <Play size={16} /> {loading ? 'Running...' : 'Execute Flow'}
                    </button>
                </div>
            </div>

            {/* Live SQL Preview Sidebar - RIGHT */}
            <div className="w-80 glass-panel border-l border-white/10 flex flex-col z-10 shrink-0">
                <div className="p-3 border-b border-white/10 bg-white/[0.02] flex items-center gap-2">
                    <Eye size={14} className="text-gray-400" />
                    <h3 className="text-xs font-bold text-gray-500 uppercase">Live SQL Preview</h3>
                </div>
                <div className="flex-1 overflow-hidden relative group">
                    <textarea
                        value={generatedSql}
                        readOnly
                        className="w-full h-full bg-[#080808] border-none p-4 font-mono text-xs text-blue-200/80 resize-none focus:outline-none"
                    />
                </div>
            </div>

        </div>
    );
}
