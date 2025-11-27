import React, { useState, useMemo } from 'react';
import { ProjectFile, AppConfig, PreviewConfig, OpenApiSpec, GraphData } from '../types';
import GeneratedAppPreview from './GeneratedAppPreview';
import { Folder, FileJson, FileCode, Copy, Check, Download, ChevronRight, ChevronDown, Play, Globe, Layout, Code as CodeIcon, Sparkles, MessageSquare } from 'lucide-react';

interface AppGeneratorProps {
  files: ProjectFile[];
  config: AppConfig;
  spec: OpenApiSpec;
  erdData?: GraphData;
  previewConfig: PreviewConfig;
  selectedFile: string;
  onSelectFile: (fileName: string) => void;
}

const AppGenerator: React.FC<AppGeneratorProps> = ({ files, config, spec, erdData, previewConfig, selectedFile, onSelectFile }) => {
  const [copied, setCopied] = useState(false);
  const [promptCopied, setPromptCopied] = useState(false);
  const [openFolders, setOpenFolders] = useState<Record<string, boolean>>({ 'src': true, 'components': true, 'pages': true });
  const [activeTab, setActiveTab] = useState<'code' | 'preview' | 'prompt'>('code');

  // Logic to get content of selected file
  const activeContent = files.find(f => f.name === selectedFile)?.content || '';

  const handleCopy = () => {
    navigator.clipboard.writeText(activeContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleFolder = (folder: string) => {
    setOpenFolders(prev => ({ ...prev, [folder]: !prev[folder] }));
  };

  const getIcon = (name: string) => {
    if (name.endsWith('.json')) return <FileJson size={14} className="text-yellow-400" />;
    if (name.endsWith('.tsx')) return <FileCode size={14} className="text-blue-400" />;
    if (name.endsWith('.ts')) return <FileCode size={14} className="text-blue-300" />;
    return <FileCode size={14} className="text-gray-400" />;
  };

  // Improved grouping: Root files (package.json) vs Src files
  const fileStructure = useMemo(() => {
    return files.reduce((acc, file) => {
        if (file.name === 'package.json' || file.name === 'tsconfig.json' || file.name === 'README.md') {
            acc.rootFiles.push({ ...file, displayName: file.name });
        } else {
            // Treat everything else as inside src/ for this demo generator
            const parts = file.name.split('/');
            if (parts.length > 1) {
                const folder = parts[0];
                if (!acc.srcFolders[folder]) acc.srcFolders[folder] = [];
                acc.srcFolders[folder].push({ ...file, displayName: parts[1] });
            } else {
                acc.srcFiles.push({ ...file, displayName: file.name });
            }
        }
        return acc;
    }, { rootFiles: [], srcFiles: [], srcFolders: {} as Record<string, any[]> });
  }, [files]);

  // --- MEGA PROMPT GENERATOR ---
  const generateContextPrompt = () => {
      const typesContent = files.find(f => f.name === 'types.ts')?.content || '// Types not found';
      const apiContent = files.find(f => f.name === 'api.ts')?.content || '// Api not found';
      
      const relationships = erdData?.edges.map(e => `- Entity '${e.source}' refers to '${e.target}' via field '${e.label}'`).join('\n') || 'No explicit relationships defined.';
      
      const entities = erdData?.nodes.map(n => `- ${n.label}: [${n.fields.slice(0, 5).join(', ')}...]`).join('\n') || 'No entities extracted.';

      return `
You are an Expert React & TypeScript Developer specialized in Etendo/Openbravo ERP systems.

# PROJECT CONTEXT
- **App Name:** ${spec.info.title}
- **Base URL:** ${config.baseUrl}
- **Authentication:** Bearer Token (handled in api.ts)

# BACKEND ARCHITECTURE & RULES (CRITICAL)
1. **Response Structure:** The API returns data in a specific format:
   - Success: \`{ response: { data: [ ...items ] } }\`
   - Errors: \`{ response: { error: { message: "..." } } }\`
   - *Always unwrap 'response.data' when handling responses.*
   
2. **Identifiers:** 
   - Every foreign key field (e.g., \`businessPartner\`) has a companion identifier field (e.g., \`businessPartner$_identifier\`).
   - ALWAYS display the \`$_identifier\` version in UI tables/forms instead of the raw ID.

# DATA MODEL
## Entities
${entities}

## Relationships (Inferred)
${relationships}

# CORE SCAFFOLDING
The following files already exist. USE THEM. Do not rewrite them unless necessary.

## 1. types.ts (Data Interfaces)
\`\`\`typescript
${typesContent}
\`\`\`

## 2. api.ts (Fetch Wrapper & Endpoints)
\`\`\`typescript
${apiContent}
\`\`\`

# TASK FOR AI
Please generate a React component (or modify an existing one) based on the specific user request below. Ensure you:
1. Use 'lucide-react' for icons.
2. Use 'recharts' for any visualization.
3. Use Tailwind CSS for styling (VS Code theme inspired).
4. Handle the specific Etendo JSON structure described above.
5. Use the \`api.ts\` methods provided.

[USER REQUEST HERE]: 
`;
  };

  const contextPrompt = useMemo(() => generateContextPrompt(), [files, erdData, config, spec]);

  return (
    <div className="flex-1 h-full flex flex-col bg-vscode-editor text-vscode-text overflow-hidden animate-in fade-in duration-300">
      {/* Top Header / Toolbar */}
      <div className="h-12 border-b border-vscode-border bg-vscode-activityBar flex items-center justify-between px-4">
        <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
                <span className="font-semibold text-white">Project: {spec.info.title}</span>
                <span className="text-xs bg-vscode-accent px-2 py-0.5 rounded-full text-white">v{spec.info.version}</span>
            </div>
            
            {/* View Switcher */}
            <div className="bg-[#1e1e1e] p-0.5 rounded flex items-center border border-vscode-border">
                <button 
                    onClick={() => setActiveTab('code')}
                    className={`flex items-center gap-2 px-3 py-1 text-xs rounded transition-colors ${activeTab === 'code' ? 'bg-vscode-highlight text-white' : 'text-gray-400 hover:text-gray-200'}`}
                >
                    <CodeIcon size={14} />
                    Code
                </button>
                <button 
                    onClick={() => setActiveTab('preview')}
                    className={`flex items-center gap-2 px-3 py-1 text-xs rounded transition-colors ${activeTab === 'preview' ? 'bg-green-700 text-white' : 'text-gray-400 hover:text-gray-200'}`}
                >
                    <Play size={14} />
                    Preview App
                </button>
                <button 
                    onClick={() => setActiveTab('prompt')}
                    className={`flex items-center gap-2 px-3 py-1 text-xs rounded transition-colors ${activeTab === 'prompt' ? 'bg-purple-700 text-white' : 'text-gray-400 hover:text-gray-200'}`}
                >
                    <Sparkles size={14} />
                    AI Context
                </button>
            </div>
        </div>
        <button className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-xs px-3 py-1.5 rounded transition-colors">
            <Download size={14} />
            Download ZIP
        </button>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar: Explorer */}
        <div className={`w-64 bg-vscode-sidebar border-r border-vscode-border flex flex-col ${activeTab === 'preview' || activeTab === 'prompt' ? 'hidden' : 'flex'}`}>
          <div className="p-3 text-xs font-bold text-gray-400 uppercase tracking-wider flex justify-between items-center">
            <span>Explorer</span>
            <Layout size={14} className="text-gray-500" />
          </div>
          <div className="flex-1 overflow-y-auto select-none p-2">
            
            {/* SRC Folder */}
            <div 
                className="flex items-center gap-1 px-2 py-1 cursor-pointer hover:bg-vscode-activityBar text-gray-300"
                onClick={() => toggleFolder('src')}
            >
                {openFolders['src'] ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                <Folder size={14} className="text-blue-400" />
                <span className="text-sm font-semibold">src</span>
            </div>

            {openFolders['src'] && (
                <div className="pl-4 border-l border-gray-700 ml-2.5">
                     {/* Subfolders in src */}
                     {Object.keys(fileStructure.srcFolders).map(folder => (
                        <div key={folder}>
                            <div 
                                className="flex items-center gap-1 px-2 py-1 cursor-pointer hover:bg-vscode-activityBar text-gray-300"
                                onClick={() => toggleFolder(folder)}
                            >
                                {openFolders[folder] ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                                <Folder size={14} className="text-yellow-400" />
                                <span className="text-sm">{folder}</span>
                            </div>
                            {openFolders[folder] && (
                                <div className="pl-4 border-l border-gray-700 ml-2">
                                    {fileStructure.srcFolders[folder].map((file: any) => (
                                        <div
                                            key={file.name}
                                            onClick={() => onSelectFile(file.name)}
                                            className={`
                                                flex items-center gap-2 px-2 py-1.5 cursor-pointer rounded text-sm transition-colors
                                                ${selectedFile === file.name ? 'bg-vscode-activityBar text-white' : 'text-gray-400 hover:text-white hover:bg-vscode-activityBar/50'}
                                            `}
                                        >
                                            {getIcon(file.name)}
                                            <span>{file.displayName}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                     ))}

                     {/* Files in src root */}
                     {fileStructure.srcFiles.map((file: any) => (
                        <div
                            key={file.name}
                            onClick={() => onSelectFile(file.name)}
                            className={`
                                flex items-center gap-2 px-2 py-1.5 cursor-pointer rounded text-sm transition-colors
                                ${selectedFile === file.name ? 'bg-vscode-activityBar text-white' : 'text-gray-400 hover:text-white hover:bg-vscode-activityBar/50'}
                            `}
                        >
                            {getIcon(file.name)}
                            <span>{file.displayName}</span>
                        </div>
                    ))}
                </div>
            )}

            {/* Root Files (Outside Src) */}
             <div className="mt-2 pt-2 border-t border-gray-800">
                {fileStructure.rootFiles.map((file: any) => (
                    <div
                        key={file.name}
                        onClick={() => onSelectFile(file.name)}
                        className={`
                            flex items-center gap-2 px-2 py-1.5 cursor-pointer rounded text-sm transition-colors
                            ${selectedFile === file.name ? 'bg-vscode-activityBar text-white' : 'text-gray-400 hover:text-white hover:bg-vscode-activityBar/50'}
                        `}
                    >
                        {getIcon(file.name)}
                        <span>{file.displayName}</span>
                    </div>
                ))}
             </div>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#1e1e1e]">
          
          {activeTab === 'code' ? (
            <>
                {/* File Path Breadcrumb */}
                <div className="bg-vscode-editor text-xs text-gray-500 px-4 py-2 border-b border-vscode-border flex items-center gap-2">
                    {selectedFile.includes('/') ? <span>src</span> : <span>root</span>}
                    <ChevronRight size={12} />
                    <span className="text-gray-300">{selectedFile}</span>
                </div>

                {/* Code Editor */}
                <div className="flex-1 relative overflow-hidden group">
                    <div className="absolute top-4 right-4 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                            onClick={handleCopy}
                            className={`flex items-center gap-1 bg-vscode-activityBar border border-vscode-border text-gray-300 hover:text-white px-3 py-1.5 rounded text-xs shadow-lg transition-all ${copied ? 'bg-green-900/40 border-green-700/50 text-green-400' : ''}`}
                        >
                            {copied ? <Check size={14} className="text-green-400"/> : <Copy size={14} />}
                            {copied ? 'Copied' : 'Copy'}
                        </button>
                    </div>
                    <pre className="h-full w-full overflow-auto p-4 text-sm font-mono text-gray-300 leading-relaxed custom-scrollbar">
                        <code>{activeContent}</code>
                    </pre>
                </div>
            </>
          ) : activeTab === 'prompt' ? (
              /* PROMPT BUILDER VIEW */
              <div className="flex-1 flex flex-col h-full bg-[#1e1e1e] p-6">
                  <div className="mb-4">
                      <h2 className="text-xl font-bold text-white flex items-center gap-2">
                          <Sparkles className="text-purple-400" />
                          AI Prompt Context
                      </h2>
                      <p className="text-gray-400 text-sm mt-1">
                          This section generates a highly detailed context prompt containing your OpenApi spec, ERD relationships, and existing helper code. 
                          Copy this to ChatGPT, Claude, or Gemini to generate consistent React code for this project.
                      </p>
                  </div>

                  <div className="flex-1 relative border border-vscode-border rounded-lg overflow-hidden flex flex-col bg-[#0d1117]">
                      <div className="absolute top-4 right-4 z-10">
                          <button 
                              onClick={() => {
                                  navigator.clipboard.writeText(contextPrompt);
                                  setPromptCopied(true);
                                  setTimeout(() => setPromptCopied(false), 2000);
                              }}
                              className={`flex items-center gap-2 px-4 py-2 rounded font-bold text-sm shadow-lg transition-all ${
                                  promptCopied 
                                  ? 'bg-green-600 text-white' 
                                  : 'bg-purple-600 hover:bg-purple-500 text-white'
                              }`}
                          >
                              {promptCopied ? <Check size={16} /> : <Copy size={16} />}
                              {promptCopied ? 'Context Copied!' : 'Copy Context'}
                          </button>
                      </div>
                      <textarea
                          className="flex-1 w-full h-full bg-[#0d1117] text-gray-300 font-mono text-xs p-6 resize-none focus:outline-none custom-scrollbar leading-relaxed"
                          value={contextPrompt}
                          readOnly
                      />
                  </div>
              </div>
          ) : (
            /* Browser Preview Simulation */
            <div className="flex-1 flex flex-col bg-gray-100 h-full p-4">
                 <div className="w-full h-full bg-white rounded-lg shadow-2xl flex flex-col overflow-hidden border border-gray-300">
                    {/* Fake Browser Toolbar */}
                    <div className="bg-gray-100 border-b border-gray-200 px-4 py-2 flex items-center gap-4">
                        <div className="flex gap-1.5">
                            <div className="w-3 h-3 rounded-full bg-red-400"></div>
                            <div className="w-3 h-3 rounded-full bg-yellow-400"></div>
                            <div className="w-3 h-3 rounded-full bg-green-400"></div>
                        </div>
                        <div className="flex-1 bg-white border border-gray-300 rounded px-3 py-1 text-xs text-gray-600 flex items-center gap-2 shadow-sm truncate">
                            <Globe size={12} className="text-gray-400" />
                            <span>{config.baseUrl}</span>
                        </div>
                    </div>
                    {/* Viewport */}
                    <div className="flex-1 overflow-auto bg-gray-50 relative">
                        <GeneratedAppPreview 
                          spec={spec} 
                          config={config} 
                          previewConfig={previewConfig}
                          files={files}
                        />
                    </div>
                 </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AppGenerator;