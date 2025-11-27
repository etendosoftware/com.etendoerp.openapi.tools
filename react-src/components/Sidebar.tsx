import React, { useMemo, useState } from 'react';
import { OpenApiSpec, EndpointSelection } from '../types';
import { groupEndpointsByTag, getColorForMethod } from '../utils/openapiUtils';
import { ChevronRight, ChevronDown, Search, Box } from 'lucide-react';

interface SidebarProps {
  spec: OpenApiSpec;
  onSelect: (selection: EndpointSelection) => void;
  selectedEndpoint: EndpointSelection | null;
}

const Sidebar: React.FC<SidebarProps> = ({ spec, onSelect, selectedEndpoint }) => {
  const groupedEndpoints = useMemo(() => groupEndpointsByTag(spec), [spec]);
  const [openTags, setOpenTags] = useState<Record<string, boolean>>(
    Object.keys(groupedEndpoints).reduce((acc, tag) => ({ ...acc, [tag]: true }), {})
  );

  const toggleTag = (tag: string) => {
    setOpenTags(prev => ({ ...prev, [tag]: !prev[tag] }));
  };

  return (
    <div className="w-80 h-full bg-vscode-sidebar border-r border-vscode-border flex flex-col text-sm select-none">
      <div className="p-4 border-b border-vscode-border">
        <h1 className="font-bold text-vscode-text mb-2 flex items-center gap-2">
            <Box size={16} className="text-vscode-accent" />
            {spec.info.title}
        </h1>
        <div className="relative">
             <Search size={14} className="absolute left-2 top-2 text-gray-500"/>
             <input 
                type="text" 
                placeholder="Filter endpoints..." 
                className="w-full bg-vscode-activityBar text-vscode-text px-8 py-1 rounded border border-vscode-border focus:border-vscode-accent focus:outline-none text-xs"
             />
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto p-2">
        {Object.entries(groupedEndpoints).map(([tag, endpoints]) => (
          <div key={tag} className="mb-1">
            <div 
              className="flex items-center gap-1 cursor-pointer hover:bg-vscode-activityBar px-2 py-1 rounded text-gray-300 font-semibold"
              onClick={() => toggleTag(tag)}
            >
              {openTags[tag] ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <span className="uppercase text-xs tracking-wide">{tag}</span>
            </div>
            
            {openTags[tag] && (
              <div className="ml-2 mt-1 border-l border-vscode-border pl-2 space-y-0.5">
                {endpoints.map((ep) => {
                  const isActive = selectedEndpoint?.path === ep.path && selectedEndpoint?.method === ep.method;
                  return (
                    <div 
                      key={`${ep.method}-${ep.path}`}
                      className={`
                        group flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer transition-colors
                        ${isActive ? 'bg-vscode-highlight text-white' : 'hover:bg-vscode-activityBar text-gray-400'}
                      `}
                      onClick={() => onSelect(ep)}
                    >
                      <span className={`text-[10px] font-mono font-bold w-12 text-right uppercase ${getColorForMethod(ep.method)}`}>
                        {ep.method}
                      </span>
                      <span className="truncate text-xs" title={ep.path}>{ep.path}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="p-2 border-t border-vscode-border text-xs text-gray-500 text-center">
        {spec.info.version} • OpenAPI 3.0
      </div>
    </div>
  );
};

export default Sidebar;
