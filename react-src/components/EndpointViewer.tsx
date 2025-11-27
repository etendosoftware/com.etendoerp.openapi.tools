import React, { useState, useEffect, useMemo } from 'react';
import { EndpointSelection, AppConfig, OpenApiSpec, GraphData } from '../types';
import { getBgColorForMethod, getColumnsFromOperation } from '../utils/openapiUtils';
import DynamicForm from './DynamicForm';
import { Play, Code, Loader2, Info, AlertTriangle, Search, X, Check, Table as TableIcon, FileJson } from 'lucide-react';

interface EndpointViewerProps {
  endpoint: EndpointSelection;
  config: AppConfig;
  spec?: OpenApiSpec;
  erdData?: GraphData;
}

interface LookupOption {
    id: string;
    identifier: string;
    raw: any;
}

const EndpointViewer: React.FC<EndpointViewerProps> = ({ endpoint, config, spec, erdData }) => {
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<any>(null);
  const [status, setStatus] = useState<number | null>(null);
  const [reqError, setReqError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'table' | 'json'>('table');

  // Lookup State
  const [lookupField, setLookupField] = useState<string | null>(null);
  const [lookupTargetEntity, setLookupTargetEntity] = useState<string>('');
  const [lookupResults, setLookupResults] = useState<LookupOption[]>([]);
  const [lookupLoading, setLookupLoading] = useState(false);

  // Determine Columns for Table View (only for GET)
  const columns = useMemo(() => {
    if (endpoint.method !== 'get' || !spec) return [];
    return getColumnsFromOperation(endpoint.operation, spec);
  }, [endpoint, spec]);

  // Extract Datasource Endpoints for Lookup
  const availableEntities = useMemo(() => {
      if (!spec || !spec.paths) return [];
      const entities: { name: string; path: string }[] = [];
      Object.keys(spec.paths).forEach(path => {
          // Look for GET endpoints that look like datasources
          if (spec.paths[path].get && path.includes('/datasource/')) {
              const name = path.split('/').pop() || path;
              entities.push({ name, path });
          }
      });
      return entities;
  }, [spec]);

  // Reset state when endpoint changes
  useEffect(() => {
    setFormValues({});
    setResponse(null);
    setStatus(null);
    setReqError(null);
    setLookupField(null);
    setViewMode('table'); // Default to table for new endpoint
  }, [endpoint]);

  const handleFormChange = (key: string, value: any) => {
    setFormValues(prev => ({ ...prev, [key]: value }));
  };

  const handleLookupClick = (fieldName: string) => {
      setLookupField(fieldName);
      setLookupResults([]);
      
      let bestMatch = null;

      // 1. Check if ERD data has a known relationship for this field
      if (erdData && endpoint) {
          // Assuming endpoint path /sws/.../datasource/EntityName
          const currentEntityName = endpoint.path.split('/').pop();
          
          if (currentEntityName) {
              // Find edge: Source = CurrentEntity, Label = fieldName
              const edge = erdData.edges.find(e => 
                  e.source === currentEntityName && e.label === fieldName
              );

              if (edge) {
                  // Found an explicit link from AI ERD!
                  bestMatch = availableEntities.find(e => e.name === edge.target);
                  console.log(`[Smart Lookup] Found ERD link: ${currentEntityName}.${fieldName} -> ${edge.target}`);
              }
          }
      }

      // 2. Fallback Heuristics if no ERD link found
      if (!bestMatch) {
          // Exact match (case insensitive)
          bestMatch = availableEntities.find(e => e.name.toLowerCase() === fieldName.toLowerCase());
          
          if (!bestMatch) {
              // Try fuzzy match: does field name contain entity name?
               bestMatch = availableEntities.find(e => fieldName.toLowerCase().includes(e.name.toLowerCase()));
          }
          if (!bestMatch) {
              // Try reverse: does entity name contain field name (minus id)?
              const cleanField = fieldName.replace(/id$/i, '');
              bestMatch = availableEntities.find(e => e.name.toLowerCase().includes(cleanField.toLowerCase()));
          }
      }

      if (bestMatch) {
          setLookupTargetEntity(bestMatch.name);
          // Auto fetch if match found
          fetchLookupData(bestMatch.path);
      } else if (availableEntities.length > 0) {
          // Fallback to first available if totally lost, user can change dropdown
          setLookupTargetEntity(availableEntities[0].name);
          fetchLookupData(availableEntities[0].path);
      }
  };

  const fetchLookupData = async (path?: string) => {
      const entityPath = path || availableEntities.find(e => e.name === lookupTargetEntity)?.path;
      if (!entityPath) return;

      setLookupLoading(true);
      try {
          const url = `${config.baseUrl}${entityPath}?_startRow=0&_endRow=50`;
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (config.apiToken) headers['Authorization'] = `Bearer ${config.apiToken}`;

          const res = await fetch(url, { headers });
          const json = await res.json();
          
          // Parse Etendo response structure
          let items: any[] = [];
          if (json.response?.data) items = json.response.data;
          else if (json.data) items = json.data;
          else if (Array.isArray(json)) items = json;

          const options: LookupOption[] = items.map((item: any) => ({
              id: item.id || 'N/A',
              identifier: item._identifier || item.name || item.searchKey || item.id,
              raw: item
          }));

          setLookupResults(options);

      } catch (e) {
          console.error("Lookup failed", e);
      } finally {
          setLookupLoading(false);
      }
  };

  const handleSelectLookup = (option: LookupOption) => {
      if (lookupField) {
          handleFormChange(lookupField, option.id);
          setLookupField(null); // Close modal
      }
  };

  const executeRequest = async () => {
    setLoading(true);
    setResponse(null);
    setStatus(null);
    setReqError(null);

    try {
        // 1. Construct URL
        let url = `${config.baseUrl}${endpoint.path}`;
        
        // Replace Path Parameters
        const queryParams: string[] = [];
        endpoint.operation.parameters?.forEach(param => {
            if (param.in === 'path') {
                const val = formValues[param.name];
                if (!val) throw new Error(`Missing required path parameter: ${param.name}`);
                url = url.replace(`{${param.name}}`, val);
            } else if (param.in === 'query') {
                const val = formValues[param.name];
                if (val !== undefined && val !== '') {
                    queryParams.push(`${param.name}=${encodeURIComponent(val)}`);
                }
            }
        });

        if (queryParams.length > 0) {
            url += `?${queryParams.join('&')}`;
        }

        // 2. Prepare Headers
        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
        };

        if (config.apiToken) {
            headers['Authorization'] = `Bearer ${config.apiToken}`;
        }

        // 3. Prepare Body
        const body = endpoint.operation.requestBody ? JSON.stringify(formValues) : undefined;

        // 4. Execute Fetch
        const res = await fetch(url, {
            method: endpoint.method.toUpperCase(),
            headers,
            body: (endpoint.method !== 'get' && endpoint.method !== 'head') ? body : undefined
        });

        setStatus(res.status);
        
        const contentType = res.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
            const data = await res.json();
            setResponse(data);
        } else {
            const text = await res.text();
            setResponse(text);
        }

    } catch (e: any) {
        setReqError(e.message);
        setResponse({ error: "Network Error", details: e.message });
    } finally {
        setLoading(false);
    }
  };

  const methodColor = getBgColorForMethod(endpoint.method);
  const requestBodySchema = endpoint.operation.requestBody?.content?.['application/json']?.schema;

  // Helper to get array data from response for Table View
  const getTableData = () => {
      if (!response) return [];
      if (response.response?.data && Array.isArray(response.response.data)) return response.response.data;
      if (Array.isArray(response)) return response;
      if (response.items && Array.isArray(response.items)) return response.items;
      if (response.data && Array.isArray(response.data)) return response.data;
      return [];
  };

  const tableData = getTableData();
  const showTable = endpoint.method === 'get' && Array.isArray(tableData) && tableData.length > 0 && columns.length > 0;

  return (
    <div className="flex-1 h-full flex flex-col overflow-hidden bg-vscode-editor relative">
      {/* Header */}
      <div className="p-6 border-b border-vscode-border bg-vscode-bg">
        <div className="flex items-center gap-3 mb-3">
          <span className={`px-3 py-1 rounded-md text-sm font-bold uppercase tracking-wide border ${methodColor} text-gray-200`}>
            {endpoint.method}
          </span>
          <h2 className="text-xl font-semibold text-white tracking-tight">{endpoint.path}</h2>
        </div>
        <p className="text-gray-400 text-sm max-w-3xl">
          {endpoint.operation.summary || endpoint.operation.description || "No description provided."}
        </p>
      </div>

      {/* Main Content: Form & Response */}
      <div className="flex-1 overflow-y-auto p-6 space-y-8">
        
        {/* Input Section */}
        <div className="max-w-4xl">
          <div className="flex items-center gap-2 mb-4 pb-2 border-b border-vscode-border">
            <Info size={16} className="text-vscode-accent" />
            <h3 className="font-semibold text-lg">Request Configuration</h3>
          </div>
          
          <DynamicForm 
            parameters={endpoint.operation.parameters}
            requestBodySchema={requestBodySchema}
            values={formValues}
            onChange={handleFormChange}
            onLookup={availableEntities.length > 0 ? handleLookupClick : undefined}
          />

          <div className="mt-6 flex justify-between items-center">
            <div className="text-xs text-gray-500 font-mono">
                Target: {config.baseUrl}
            </div>
            <button
              onClick={executeRequest}
              disabled={loading}
              className={`
                flex items-center gap-2 px-6 py-2 rounded-md font-medium text-white transition-all
                ${loading ? 'bg-vscode-activityBar cursor-not-allowed opacity-70' : 'bg-vscode-accent hover:bg-blue-600 shadow-lg hover:shadow-blue-900/20'}
              `}
            >
              {loading ? <Loader2 size={18} className="animate-spin" /> : <Play size={18} className="fill-current" />}
              {loading ? 'Sending Request...' : 'Execute Real Request'}
            </button>
          </div>
        </div>

        {/* Response Section */}
        {(status !== null || reqError) && (
           <div className="max-w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
             <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                    <Code size={16} className={reqError ? "text-red-400" : "text-green-400"} />
                    <h3 className="font-semibold text-lg">Response</h3>
                </div>
                <div className="flex items-center gap-4">
                    {/* View Toggle */}
                    {showTable && (
                        <div className="bg-black/20 rounded p-1 flex border border-vscode-border">
                            <button 
                                onClick={() => setViewMode('table')}
                                className={`p-1.5 rounded transition-colors ${viewMode === 'table' ? 'bg-vscode-highlight text-white' : 'text-gray-400 hover:text-white'}`}
                                title="Grid View"
                            >
                                <TableIcon size={14} />
                            </button>
                            <button 
                                onClick={() => setViewMode('json')}
                                className={`p-1.5 rounded transition-colors ${viewMode === 'json' ? 'bg-vscode-highlight text-white' : 'text-gray-400 hover:text-white'}`}
                                title="JSON View"
                            >
                                <FileJson size={14} />
                            </button>
                        </div>
                    )}

                    {status && (
                        <div className={`px-2 py-0.5 rounded text-xs font-mono font-bold ${status >= 200 && status < 300 ? 'bg-green-900/50 text-green-400' : 'bg-red-900/50 text-red-400'}`}>
                            Status: {status}
                        </div>
                    )}
                </div>
             </div>
             
             {reqError && (
                 <div className="mb-2 p-3 bg-red-900/20 border border-red-900/50 rounded flex items-center gap-2 text-red-300 text-sm">
                     <AlertTriangle size={16} />
                     {reqError}
                 </div>
             )}

             {viewMode === 'table' && showTable ? (
                 <div className="bg-[#0d1117] rounded-lg border border-vscode-border shadow-inner overflow-hidden">
                     <div className="overflow-x-auto max-h-[500px]">
                         <table className="w-full text-left text-sm border-collapse">
                             <thead className="bg-vscode-activityBar text-gray-300 sticky top-0 z-10 shadow-sm">
                                 <tr>
                                     {columns.map(col => (
                                         <th key={col} className="p-3 font-semibold border-b border-vscode-border whitespace-nowrap text-xs uppercase tracking-wider">
                                             {col.replace(/_/g, ' ')}
                                         </th>
                                     ))}
                                 </tr>
                             </thead>
                             <tbody className="divide-y divide-vscode-border/50">
                                 {tableData.map((row: any, i: number) => (
                                     <tr key={i} className="hover:bg-vscode-highlight/20 transition-colors">
                                         {columns.map(col => (
                                             <td key={col} className="p-3 text-gray-400 font-mono text-xs border-r border-vscode-border/30 last:border-0 max-w-[250px] truncate" title={String(row[col])}>
                                                 {typeof row[col] === 'object' && row[col] !== null 
                                                    ? JSON.stringify(row[col]) 
                                                    : String(row[col] ?? '')}
                                             </td>
                                         ))}
                                     </tr>
                                 ))}
                             </tbody>
                         </table>
                     </div>
                     <div className="p-2 bg-vscode-activityBar border-t border-vscode-border text-xs text-gray-500 text-right">
                         Showing {tableData.length} records
                     </div>
                 </div>
             ) : (
                <div className="bg-[#0d1117] rounded-lg border border-vscode-border p-4 shadow-inner overflow-hidden relative group">
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                            onClick={() => navigator.clipboard.writeText(JSON.stringify(response, null, 2))}
                            className="text-xs bg-gray-700 hover:bg-gray-600 text-white px-2 py-1 rounded"
                        >
                            Copy
                        </button>
                    </div>
                    <pre className="font-mono text-sm text-gray-300 overflow-auto max-h-[500px] custom-scrollbar">
                    {JSON.stringify(response, null, 2)}
                    </pre>
                </div>
             )}
           </div>
        )}
      </div>

      {/* LOOKUP MODAL */}
      {lookupField && (
          <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6 animate-in fade-in duration-200">
              <div className="bg-[#1e1e1e] border border-vscode-border rounded-lg shadow-2xl w-full max-w-2xl flex flex-col max-h-[80vh]">
                  <div className="p-4 border-b border-vscode-border flex justify-between items-center bg-vscode-activityBar">
                      <h3 className="font-bold text-white flex items-center gap-2">
                          <Search size={18} className="text-vscode-accent" />
                          Lookup: {lookupField}
                      </h3>
                      <button onClick={() => setLookupField(null)} className="text-gray-400 hover:text-white">
                          <X size={18} />
                      </button>
                  </div>
                  
                  <div className="p-4 border-b border-vscode-border bg-vscode-bg flex gap-2">
                      <select 
                        className="flex-1 bg-vscode-activityBar border border-vscode-border text-white text-sm rounded px-3 py-2 focus:outline-none focus:border-vscode-accent"
                        value={lookupTargetEntity}
                        onChange={(e) => {
                            setLookupTargetEntity(e.target.value);
                            fetchLookupData(availableEntities.find(ent => ent.name === e.target.value)?.path);
                        }}
                      >
                          {availableEntities.map(ent => (
                              <option key={ent.name} value={ent.name}>{ent.name}</option>
                          ))}
                      </select>
                      <button 
                        onClick={() => fetchLookupData()}
                        disabled={lookupLoading}
                        className="bg-vscode-accent hover:bg-blue-600 text-white px-4 py-2 rounded text-sm font-medium transition-colors flex items-center gap-2"
                      >
                          {lookupLoading ? <Loader2 size={14} className="animate-spin" /> : 'Fetch'}
                      </button>
                  </div>

                  <div className="flex-1 overflow-auto p-0 bg-vscode-editor">
                      {lookupLoading ? (
                          <div className="flex justify-center items-center h-48">
                              <Loader2 size={32} className="animate-spin text-vscode-accent" />
                          </div>
                      ) : lookupResults.length > 0 ? (
                          <table className="w-full text-left text-sm border-collapse">
                              <thead className="bg-vscode-activityBar text-gray-400 sticky top-0">
                                  <tr>
                                      <th className="p-3 font-medium">Identifier</th>
                                      <th className="p-3 font-medium">ID</th>
                                      <th className="p-3 text-right">Action</th>
                                  </tr>
                              </thead>
                              <tbody className="divide-y divide-vscode-border">
                                  {lookupResults.map((res) => (
                                      <tr key={res.id} className="hover:bg-vscode-activityBar/50 group transition-colors">
                                          <td className="p-3 text-white font-medium">{res.identifier}</td>
                                          <td className="p-3 text-gray-500 font-mono text-xs">{res.id}</td>
                                          <td className="p-3 text-right">
                                              <button 
                                                onClick={() => handleSelectLookup(res)}
                                                className="bg-green-700/50 hover:bg-green-600 text-green-100 px-3 py-1 rounded text-xs border border-green-700 flex items-center gap-1 ml-auto"
                                              >
                                                  <Check size={12} /> Select
                                              </button>
                                          </td>
                                      </tr>
                                  ))}
                              </tbody>
                          </table>
                      ) : (
                          <div className="text-center text-gray-500 py-12">
                              No results found. Click 'Fetch' to load data.
                          </div>
                      )}
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};

export default EndpointViewer;