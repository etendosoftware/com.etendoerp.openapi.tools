import React, { useEffect, useState, useRef } from 'react';
import { OpenApiSpec, GraphData, Node, Edge } from '../types';
import { Share2, Network, RefreshCw, Info, Trash2, Link as LinkIcon, X, GripHorizontal } from 'lucide-react';

interface ERDViewerProps {
  spec: OpenApiSpec;
  data: GraphData;
  onDataChange: (data: GraphData) => void;
}

const CARD_WIDTH = 240;
const HEADER_HEIGHT = 36;
const FIELD_HEIGHT = 22;
const MAX_VISIBLE_FIELDS = 10;
const COLUMNS = 3; 
const X_SPACING = CARD_WIDTH + 80;
const Y_SPACING = 350;

const ERDViewer: React.FC<ERDViewerProps> = ({ spec, data, onDataChange }) => {
  // Interaction State
  const [draggingNode, setDraggingNode] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  
  // Connection Mode State
  const [connectMode, setConnectMode] = useState(false);
  const [connectSource, setConnectSource] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  const extractEntitiesFromPaths = (spec: OpenApiSpec) => {
    const entities: Record<string, string[]> = {};

    if (!spec.paths) return entities;

    Object.entries(spec.paths).forEach(([path, pathItem]) => {
        // Match Etendo Datasource Pattern: /sws/com.etendoerp.etendorx.datasource/{EntityName}
        const match = path.match(/\/sws\/.*\.datasource\/(\w+)$/);
        
        if (match && pathItem.get) {
             const entityName = match[1];
             const fields = new Set<string>();

             const response = pathItem.get.responses?.['200'];
             const jsonContent = response?.content?.['application/json'];
             
             // STRICTLY USE EXAMPLE VALUES as requested
             if (jsonContent?.example) {
                 try {
                     const exampleStr = typeof jsonContent.example === 'string' 
                        ? jsonContent.example 
                        : JSON.stringify(jsonContent.example);
                     
                     const parsed = JSON.parse(exampleStr);
                     
                     // Etendo Structure: { response: { data: [ { ...fields } ] } }
                     const dataItems = parsed.response?.data || parsed.data || (Array.isArray(parsed) ? parsed : []);
                     
                     if (Array.isArray(dataItems) && dataItems.length > 0) {
                         // Extract keys from the first item
                         Object.keys(dataItems[0]).forEach(k => fields.add(k));
                     }
                 } catch (e) {
                     console.warn(`Could not parse example for ${entityName}`, e);
                 }
             }

             // Fallback to Schema if no example fields found (safety net)
             if (fields.size === 0 && jsonContent?.schema) {
                if (jsonContent.schema.properties?.response?.properties?.data?.items?.properties) {
                     Object.keys(jsonContent.schema.properties.response.properties.data.items.properties).forEach(k => fields.add(k));
                }
             }

             if (fields.size > 0) {
                 entities[entityName] = Array.from(fields);
             }
        }
    });

    return entities;
  };

  const loadEntities = () => {
    const entityMap = extractEntitiesFromPaths(spec);
    const entityNames = Object.keys(entityMap);

    if (entityNames.length === 0) {
        console.warn("No Etendo Datasource entities found in spec.");
    }

    // --- COMPACT GRID LAYOUT CALCULATION ---
    const nodes: Node[] = entityNames.map((name, i) => {
        const col = i % COLUMNS;
        const row = Math.floor(i / COLUMNS);
        
        return {
            id: name,
            label: name,
            fields: entityMap[name] || [],
            x: 50 + (col * X_SPACING),
            y: 50 + (row * Y_SPACING)
        };
    });

    // Reset with nodes and EMPTY relationships (manual mode)
    onDataChange({ nodes, edges: [] });
  };

  useEffect(() => {
      // Automatically generate if we have a spec but no nodes yet (i.e., new spec loaded)
      if (spec.paths && data.nodes.length === 0) {
          loadEntities();
      }
  }, [spec, data.nodes.length]);

  // --- Graph Interaction Handlers ---

  const handleMouseDown = (e: React.MouseEvent, nodeId: string) => {
    if (connectMode) {
        e.stopPropagation();
        if (connectSource === null) {
            setConnectSource(nodeId);
        } else {
            if (connectSource !== nodeId) {
                const newEdge: Edge = {
                    id: `manual-${Date.now()}`,
                    source: connectSource,
                    target: nodeId,
                    label: 'rel'
                };
                onDataChange({
                    ...data,
                    edges: [...data.edges, newEdge]
                });
            }
            setConnectSource(null);
            setConnectMode(false);
        }
        return;
    }

    const node = data.nodes.find(n => n.id === nodeId);
    if (node) {
        setDraggingNode(nodeId);
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        setDragOffset({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (draggingNode && containerRef.current) {
        const containerRect = containerRef.current.getBoundingClientRect();
        
        // Calculate new position relative to container
        const scrollLeft = containerRef.current.scrollLeft;
        const scrollTop = containerRef.current.scrollTop;

        const x = (e.clientX - containerRect.left + scrollLeft) - dragOffset.x;
        const y = (e.clientY - containerRect.top + scrollTop) - dragOffset.y;

        onDataChange({
            ...data,
            nodes: data.nodes.map(n => n.id === draggingNode ? { ...n, x, y } : n)
        });
    }
  };

  const handleMouseUp = () => {
    setDraggingNode(null);
  };

  const handleDeleteEdge = (edgeId: string) => {
      onDataChange({
          ...data,
          edges: data.edges.filter(e => e.id !== edgeId)
      });
  };

  return (
    <div className="flex-1 h-full flex flex-col bg-vscode-editor text-vscode-text overflow-hidden relative">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(#3e3e42_1px,transparent_1px)] [background-size:16px_16px] opacity-20 pointer-events-none"></div>
        
        {/* Toolbar */}
        <div className="p-3 border-b border-vscode-border bg-vscode-activityBar/80 flex justify-between items-center backdrop-blur-sm z-30 shadow-md shrink-0">
            <div>
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <Network className="text-purple-400" size={18} />
                    ERD Builder (Manual)
                </h2>
                <div className="flex items-center gap-2 text-[10px] text-gray-400">
                    <Info size={10} />
                    <span>Entities extracted from OpenAPI. Create relationships manually to enable lookups.</span>
                </div>
            </div>
            <div className="flex items-center gap-3">
                <button 
                    onClick={() => { setConnectMode(!connectMode); setConnectSource(null); }}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded text-xs transition-all border ${connectMode ? 'bg-yellow-600/20 border-yellow-500 text-yellow-400' : 'bg-vscode-bg border-vscode-border hover:bg-vscode-activityBar'}`}
                >
                    {connectMode ? <X size={14} /> : <LinkIcon size={14} />}
                    {connectMode ? (connectSource ? 'Select Target...' : 'Select Source Node') : 'Link Nodes'}
                </button>
                <div className="h-4 w-[1px] bg-gray-600"></div>
                <button 
                    onClick={loadEntities}
                    className="flex items-center gap-2 px-3 py-1.5 bg-vscode-accent hover:bg-blue-600 text-white text-xs rounded transition-colors"
                >
                    <RefreshCw size={14} />
                    Reset Entities
                </button>
            </div>
        </div>

        {/* Canvas */}
        <div 
            ref={containerRef}
            className={`flex-1 overflow-auto relative p-0 cursor-default ${connectMode ? 'cursor-crosshair' : ''}`}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
        >
            <div className="w-[3000px] h-[3000px] relative"> 
                <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
                    <defs>
                        <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                            <polygon points="0 0, 10 3.5, 0 7" fill="#6b7280" />
                        </marker>
                    </defs>
                    {data.edges.map((edge) => {
                        const source = data.nodes.find(n => n.id === edge.source);
                        const target = data.nodes.find(n => n.id === edge.target);
                        
                        if (!source || !target) return null;

                        // Calculate card centers
                        const x1 = source.x + CARD_WIDTH / 2;
                        const y1 = source.y + HEADER_HEIGHT + (Math.min(source.fields.length, MAX_VISIBLE_FIELDS) * FIELD_HEIGHT) / 2;
                        const x2 = target.x + CARD_WIDTH / 2;
                        const y2 = target.y + HEADER_HEIGHT + (Math.min(target.fields.length, MAX_VISIBLE_FIELDS) * FIELD_HEIGHT) / 2;

                        return (
                            <g key={edge.id}>
                                <line 
                                    x1={x1} y1={y1} 
                                    x2={x2} y2={y2} 
                                    stroke="#4b5563" 
                                    strokeWidth="2"
                                    strokeDasharray="5,5"
                                    markerEnd="url(#arrowhead)"
                                />
                            </g>
                        );
                    })}
                </svg>

                {/* Edge Labels */}
                {data.edges.map((edge) => {
                        const source = data.nodes.find(n => n.id === edge.source);
                        const target = data.nodes.find(n => n.id === edge.target);
                        if (!source || !target) return null;

                        const x1 = source.x + CARD_WIDTH / 2;
                        const y1 = source.y + HEADER_HEIGHT + (Math.min(source.fields.length, MAX_VISIBLE_FIELDS) * FIELD_HEIGHT) / 2;
                        const x2 = target.x + CARD_WIDTH / 2;
                        const y2 = target.y + HEADER_HEIGHT + (Math.min(target.fields.length, MAX_VISIBLE_FIELDS) * FIELD_HEIGHT) / 2;

                        const midX = (x1 + x2) / 2;
                        const midY = (y1 + y2) / 2;

                        return (
                        <div 
                            key={`label-${edge.id}`}
                            className="absolute transform -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 bg-vscode-bg border border-gray-600 px-2 py-0.5 rounded shadow-lg z-10 group"
                            style={{ left: midX, top: midY }}
                        >
                            <span className="text-[9px] text-gray-300 font-mono">{edge.label || 'link'}</span>
                            <button 
                                onClick={() => handleDeleteEdge(edge.id)}
                                className="text-red-400 hover:text-red-300 p-0.5 ml-1 rounded hover:bg-red-900/30 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                                <Trash2 size={10} />
                            </button>
                        </div>
                        );
                })}

                {/* Nodes (Entity Cards) */}
                {data.nodes.map(node => (
                    <div
                        key={node.id}
                        className={`
                            absolute flex flex-col bg-[#1e1e1e] border-2 rounded-md shadow-xl overflow-hidden
                            transition-shadow select-none
                            ${connectMode && connectSource === node.id ? 'border-yellow-500 shadow-[0_0_15px_rgba(234,179,8,0.5)]' : ''}
                            ${connectMode && !connectSource ? 'hover:border-yellow-500 cursor-pointer' : ''}
                            ${connectMode && connectSource && connectSource !== node.id ? 'hover:border-green-500 cursor-pointer' : ''}
                            ${!connectMode ? 'border-vscode-border hover:border-blue-500/50' : ''}
                        `}
                        style={{ 
                            left: node.x, 
                            top: node.y, 
                            width: CARD_WIDTH,
                            zIndex: draggingNode === node.id ? 100 : 20 
                        }}
                        onMouseDown={(e) => handleMouseDown(e, node.id)}
                    >
                        {/* Header */}
                        <div className="h-9 bg-vscode-activityBar border-b border-vscode-border flex items-center justify-between px-3 cursor-grab active:cursor-grabbing group">
                            <span className="font-bold text-xs text-blue-300 truncate w-4/5" title={node.label}>{node.label}</span>
                            <GripHorizontal size={14} className="text-gray-600 group-hover:text-gray-400" />
                        </div>

                        {/* Fields List */}
                        <div className="bg-[#1e1e1e] p-1.5 flex flex-col gap-[1px]">
                            {node.fields.length === 0 && <span className="text-gray-600 text-[10px] italic p-2">No fields extracted</span>}
                            {node.fields.slice(0, MAX_VISIBLE_FIELDS).map((field, i) => {
                                // Heuristic highlighting based on field name
                                const isId = field === 'id';
                                const isFk = field.endsWith('$_identifier') || node.fields.includes(`${field}$_identifier`);
                                
                                return (
                                    <div key={i} className="flex items-center justify-between px-1.5 rounded hover:bg-vscode-bg h-[22px]">
                                        <div className="flex items-center gap-2 overflow-hidden w-full">
                                            <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${isId ? 'bg-yellow-500' : isFk ? 'bg-green-500' : 'bg-gray-700'}`}></div>
                                            <span className={`text-[10px] font-mono truncate w-full ${isId ? 'text-yellow-100 font-bold' : isFk ? 'text-green-100' : 'text-gray-400'}`}>
                                                {field}
                                            </span>
                                        </div>
                                        {isFk && <Share2 size={8} className="text-green-600 flex-shrink-0 ml-1" />}
                                    </div>
                                );
                            })}
                            {node.fields.length > MAX_VISIBLE_FIELDS && (
                                <div className="text-[9px] text-gray-500 text-center py-1 italic">
                                    + {node.fields.length - MAX_VISIBLE_FIELDS} more fields...
                                </div>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    </div>
  );
};

export default ERDViewer;