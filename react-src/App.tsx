import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import EndpointViewer from './components/EndpointViewer';
import AppGenerator from './components/AppGenerator';
import SpecEditor from './components/SpecEditor';
import ERDViewer from './components/ERDViewer';
import { SAMPLE_SPEC } from './constants';
import { EndpointSelection, OpenApiSpec, AppConfig, ProjectFile, PreviewConfig, GraphData } from './types';
import { Activity, Layout, Code, Network, Plug, Menu } from 'lucide-react';
import { generateProjectStructure } from './utils/codeGenerator';

type ViewMode = 'connect' | 'erd' | 'viewer' | 'generator';

const App: React.FC = () => {
  const [spec, setSpec] = useState<OpenApiSpec>(SAMPLE_SPEC);
  const [selectedEndpoint, setSelectedEndpoint] = useState<EndpointSelection | null>(null);
  const [activeView, setActiveView] = useState<ViewMode>('connect'); 
  const [config, setConfig] = useState<AppConfig>({
    baseUrl: 'https://demo.etendo.cloud/etendo', 
    apiToken: null
  });

  // Lifted ERD State
  const [erdData, setErdData] = useState<GraphData>({ nodes: [], edges: [] });

  // State for Generated App
  const [generatedFiles, setGeneratedFiles] = useState<ProjectFile[]>(() => 
    generateProjectStructure(SAMPLE_SPEC, 'https://demo.etendo.cloud/etendo')
  );
  
  // Lifted state for File Context
  const [selectedFileName, setSelectedFileName] = useState<string>('App.tsx');
  const [previewConfig, setPreviewConfig] = useState<PreviewConfig>({ showChart: false, showStats: false });
  const [initialSpecUrl, setInitialSpecUrl] = useState<string>('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const specUrl = params.get('spec');
    if (specUrl) {
      setInitialSpecUrl(specUrl);
    }
  }, []);

  // Sync generated code when spec changes
  useEffect(() => {
     const files = generateProjectStructure(spec, config.baseUrl);
     setGeneratedFiles(files);
  }, [spec, config.baseUrl]);

  const handleEndpointSelect = (selection: EndpointSelection) => {
    setSelectedEndpoint(selection);
  };

  const handleSpecUpdate = (newSpec: OpenApiSpec) => {
    setSpec(newSpec);
    setSelectedEndpoint(null);
    // Reset ERD data so it regenerates for the new spec
    setErdData({ nodes: [], edges: [] });
  };

  const handleConnectSuccess = () => {
      setActiveView('viewer');
  };

  return (
    <div className="flex h-screen w-screen bg-vscode-bg text-vscode-text font-sans overflow-hidden">
      
      {/* Activity Bar (Leftmost Strip) */}
      <div className="w-64 bg-vscode-activityBar border-r border-black flex flex-col py-4 z-20 shrink-0">
         <div 
            className={`w-full px-6 py-3 flex items-center gap-3 cursor-pointer transition-colors border-l-2 ${activeView === 'connect' ? 'border-vscode-accent bg-white/5 text-white' : 'border-transparent text-gray-500 hover:text-gray-300 hover:bg-white/5'}`}
            onClick={() => setActiveView('connect')}
         >
            <Plug size={20} strokeWidth={1.5} />
            <span className="text-sm font-medium">Setup Connection</span>
         </div>
         <div 
            className={`w-full px-6 py-3 flex items-center gap-3 cursor-pointer transition-colors border-l-2 ${activeView === 'viewer' ? 'border-vscode-accent bg-white/5 text-white' : 'border-transparent text-gray-500 hover:text-gray-300 hover:bg-white/5'}`}
            onClick={() => setActiveView('viewer')}
         >
            <Layout size={20} strokeWidth={1.5} />
            <span className="text-sm font-medium">Spec Viewer</span>
         </div>
         <div 
            className={`w-full px-6 py-3 flex items-center gap-3 cursor-pointer transition-colors border-l-2 ${activeView === 'erd' ? 'border-vscode-accent bg-white/5 text-white' : 'border-transparent text-gray-500 hover:text-gray-300 hover:bg-white/5'}`}
            onClick={() => setActiveView('erd')}
         >
            <Network size={20} strokeWidth={1.5} />
            <span className="text-sm font-medium">ER Diagram</span>
         </div>
         <div className="w-full h-[1px] bg-gray-800 my-2"></div>
         <div 
            className={`w-full px-6 py-3 flex items-center gap-3 cursor-pointer transition-colors border-l-2 ${activeView === 'generator' ? 'border-vscode-accent bg-white/5 text-white' : 'border-transparent text-gray-500 hover:text-gray-300 hover:bg-white/5'}`}
            onClick={() => setActiveView('generator')}
         >
            <Code size={20} strokeWidth={1.5} />
            <span className="text-sm font-medium">Project Explorer</span>
         </div>
      </div>

      {/* Main Layout Area */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Top Bar */}
        <div className="h-8 bg-vscode-activityBar flex items-center px-4 justify-between select-none text-xs border-b border-black shrink-0">
          <div className="flex items-center gap-2 text-gray-400">
             <Menu size={14} />
             <span className="font-bold text-blue-400">Etendo</span> 
             <span>Headless API Assistant</span>
          </div>
          <div className="flex gap-2 opacity-50 hover:opacity-100 transition-opacity">
              <div className="w-3 h-3 rounded-full bg-red-500"></div>
              <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
              <div className="w-3 h-3 rounded-full bg-green-500"></div>
          </div>
        </div>

        <div className="flex-1 flex overflow-hidden relative">
          
          {/* Conditional Sidebar (Only for Viewer Mode) */}
          {activeView === 'viewer' && (
            <Sidebar 
              spec={spec} 
              onSelect={handleEndpointSelect} 
              selectedEndpoint={selectedEndpoint}
            />
          )}

          {/* Center Column: Main Canvas */}
          <main className="flex-1 relative flex flex-col bg-vscode-editor min-w-0 overflow-hidden">
            {activeView === 'connect' ? (
               <SpecEditor 
                currentSpec={spec} 
                onUpdate={handleSpecUpdate} 
                config={config} 
                onConfigUpdate={setConfig}
                onContinue={handleConnectSuccess}
                initialUrl={initialSpecUrl}
              />
            ) : activeView === 'erd' ? (
                <ERDViewer spec={spec} data={erdData} onDataChange={setErdData} />
            ) : activeView === 'generator' ? (
              <AppGenerator 
                 files={generatedFiles} 
                 spec={spec} 
                 config={config} 
                 erdData={erdData}
                 previewConfig={previewConfig}
                 selectedFile={selectedFileName}
                 onSelectFile={setSelectedFileName}
              />
            ) : selectedEndpoint ? (
              <EndpointViewer 
                endpoint={selectedEndpoint} 
                config={config} 
                spec={spec} 
                erdData={erdData}
              />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-gray-500 gap-4">
                <Activity size={64} className="text-vscode-activityBar" />
                <div className="text-center">
                  <h2 className="text-lg font-semibold text-gray-300 mb-1">No Endpoint Selected</h2>
                  <p className="text-sm">Select an API endpoint from the sidebar.</p>
                </div>
              </div>
            )}
          </main>
        </div>
        
        {/* Bottom Status Bar */}
        <div className="h-6 bg-vscode-accent flex items-center px-3 text-[11px] text-white justify-between select-none shrink-0">
          <div className="flex items-center gap-4">
              <span className="flex items-center gap-1 font-semibold">
                <span className={`w-2 h-2 rounded-full ${config.apiToken ? 'bg-green-400' : 'bg-white'}`}></span> 
                {config.apiToken ? 'Authenticated' : 'Connected'}
              </span>
              <span className="opacity-80 uppercase tracking-wider">
                  {activeView}
              </span>
              <span className="opacity-80 truncate max-w-[200px]">{config.baseUrl}</span>
          </div>
          <div className="flex items-center gap-4 opacity-80">
              <span>{spec.info.title} v{spec.info.version}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;