import React, { useState } from 'react';
import { Save, AlertCircle, FileJson, Check, Key, Globe, Play, Lock, Download, Server, ArrowRight } from 'lucide-react';
import { isValidOpenApiSpec } from '../utils/openapiUtils';
import { OpenApiSpec, AppConfig } from '../types';

interface SpecEditorProps {
  currentSpec: OpenApiSpec;
  onUpdate: (spec: OpenApiSpec) => void;
  config: AppConfig;
  onConfigUpdate: (config: AppConfig) => void;
  onContinue: () => void;
  initialUrl?: string;
}

const SpecEditor: React.FC<SpecEditorProps> = ({ currentSpec, onUpdate, config, onConfigUpdate, onContinue, initialUrl }) => {
  const [activeTab, setActiveTab] = useState<'import' | 'json'>('import');

  // Import State
  const [importUrl, setImportUrl] = useState('https://demo.etendo.cloud/etendo/ws/com.etendoerp.openapi.openAPIController?tag=BusinessPartner');
  const [importUser, setImportUser] = useState('admin');
  const [importPass, setImportPass] = useState('admin');
  const [importLoading, setImportLoading] = useState(false);
  const [importStatus, setImportStatus] = useState<{type: 'success' | 'error', message: string} | null>(null);
  const [loginSuccess, setLoginSuccess] = useState(false);

  // Sync importUrl with initialUrl if provided
  React.useEffect(() => {
    if (initialUrl) {
        setImportUrl(initialUrl);
    }
  }, [initialUrl]);

  // JSON Editor State
  const [jsonInput, setJsonInput] = useState(JSON.stringify(currentSpec, null, 2));
  const [error, setError] = useState<string | null>(null);

  const handleImportWorkflow = async () => {
      setImportLoading(true);
      setImportStatus(null);
      setLoginSuccess(false);

      try {
          // 1. Download OpenAPI JSON with Basic Auth
          setImportStatus({ type: 'success', message: 'Fetching OpenAPI Specification...' });
          
          const authHeader = 'Basic ' + btoa(`${importUser}:${importPass}`);
          const specResponse = await fetch(importUrl, {
              headers: { 'Authorization': authHeader }
          });

          if (!specResponse.ok) {
              throw new Error(`Failed to fetch Spec: ${specResponse.statusText}`);
          }

          const specJson = await specResponse.json();
          
          // Validate Spec
          if (!specJson.openapi && !specJson.swagger) {
              throw new Error("Invalid OpenAPI/Swagger JSON response.");
          }

          // Update Spec in App
          onUpdate(specJson as OpenApiSpec);
          setJsonInput(JSON.stringify(specJson, null, 2));

          // 2. Derive Base URL
          // If import is https://host/etendo/ws/..., base is likely https://host/etendo
          let derivedBaseUrl = importUrl;
          if (importUrl.includes('/ws/')) {
              derivedBaseUrl = importUrl.split('/ws/')[0];
          }
          
          // 3. Find Login Endpoint ([POST] /sws/login)
          let loginPath = null;
          if (specJson.paths) {
              for (const path of Object.keys(specJson.paths)) {
                  if (path.includes('/sws/login') && specJson.paths[path].post) {
                      loginPath = path;
                      break;
                  }
              }
          }

          let newToken = null;

          if (loginPath) {
               setImportStatus({ type: 'success', message: `Found Login Endpoint: ${loginPath}. Authenticating...` });
               
               const loginUrl = `${derivedBaseUrl}${loginPath}`;
               const loginResponse = await fetch(loginUrl, {
                   method: 'POST',
                   headers: { 
                       'Content-Type': 'application/json' 
                   },
                   body: JSON.stringify({ username: importUser, password: importPass })
               });

               if (loginResponse.ok) {
                   const loginData = await loginResponse.json();
                   // Etendo typically returns { token: "..." } or { response: { token: "..." }}
                   newToken = loginData.token || loginData.response?.token || loginData.data?.token;
                   
                   // Sometimes token is in a nested object, handle that if needed
                   if (!newToken && loginData.response?.data?.[0]?.token) {
                       newToken = loginData.response.data[0].token;
                   }

               } else {
                   console.warn("Auto-login failed", loginResponse.statusText);
               }
          } else {
              setImportStatus({ type: 'success', message: 'Spec loaded. No /sws/login endpoint found for auto-auth.' });
          }

          // 4. Update Config
          onConfigUpdate({
              baseUrl: derivedBaseUrl,
              apiToken: newToken || null
          });

          if (newToken) {
              setImportStatus({ type: 'success', message: 'Spec Loaded & Authenticated Successfully.' });
              setLoginSuccess(true);
              setTimeout(() => {
                onContinue();
              }, 800);
          } else if (loginPath) {
               setImportStatus({ type: 'error', message: 'Loaded Spec, but Authentication failed. Please check credentials.' });
          }

      } catch (err: any) {
          setImportStatus({ type: 'error', message: err.message });
      } finally {
          setImportLoading(false);
      }
  };

  const handleSaveSpec = () => {
    setError(null);
    const result = isValidOpenApiSpec(jsonInput);
    if (result.valid && result.spec) {
      onUpdate(result.spec);
    } else {
      setError(result.error || "Invalid JSON");
    }
  };

  return (
    <div className="flex-1 h-full flex flex-col bg-vscode-editor text-vscode-text p-6 animate-in fade-in duration-300 overflow-y-auto">
      <div className="max-w-4xl mx-auto w-full flex flex-col h-full">
        
        <div className="flex items-center gap-6 mb-8 border-b border-vscode-border">
            <button 
                onClick={() => setActiveTab('import')}
                className={`pb-2 text-sm font-semibold flex items-center gap-2 transition-colors border-b-2 ${activeTab === 'import' ? 'border-vscode-accent text-white' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
            >
                <Download size={16} /> Import & Connect
            </button>
            <button 
                 onClick={() => setActiveTab('json')}
                 className={`pb-2 text-sm font-semibold flex items-center gap-2 transition-colors border-b-2 ${activeTab === 'json' ? 'border-vscode-accent text-white' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
            >
                <FileJson size={16} /> Raw JSON
            </button>
        </div>

        {activeTab === 'import' ? (
            <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
                {/* Import Section */}
                <div className="bg-[#1e1e1e] border border-vscode-border rounded-lg p-6 relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-1 h-full bg-vscode-accent"></div>
                    <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                        <Server className="text-blue-400" size={24} />
                        Step 1: Connect to Etendo
                    </h2>
                    <p className="text-sm text-gray-400 mb-6 max-w-2xl">
                        Provide the URL of your OpenAPI definition. We will fetch it using Basic Auth, parse the entities, and automatically attempt to login to <code>/sws/login</code> to obtain an authentication token.
                    </p>
                    
                    <div className="space-y-4 max-w-xl">
                        <div>
                            <label className="block text-sm font-medium text-gray-400 mb-1">OpenAPI Definition URL</label>
                            <div className="relative">
                                <Globe size={14} className="absolute left-3 top-3 text-gray-500"/>
                                <input 
                                    type="text" 
                                    value={importUrl}
                                    onChange={(e) => setImportUrl(e.target.value)}
                                    className="w-full bg-vscode-bg border border-vscode-border rounded pl-9 pr-3 py-2 text-sm text-white focus:border-vscode-accent focus:outline-none placeholder-gray-600"
                                    placeholder="https://demo.etendo.cloud/etendo/ws/..."
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-400 mb-1">Username</label>
                                <input 
                                    type="text" 
                                    value={importUser}
                                    onChange={(e) => setImportUser(e.target.value)}
                                    className="w-full bg-vscode-bg border border-vscode-border rounded px-3 py-2 text-sm text-white focus:border-vscode-accent focus:outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-400 mb-1">Password</label>
                                <input 
                                    type="password" 
                                    value={importPass}
                                    onChange={(e) => setImportPass(e.target.value)}
                                    className="w-full bg-vscode-bg border border-vscode-border rounded px-3 py-2 text-sm text-white focus:border-vscode-accent focus:outline-none"
                                />
                            </div>
                        </div>

                        {importStatus && (
                             <div className={`p-3 rounded border text-sm flex items-center gap-2 animate-in fade-in slide-in-from-top-2 ${importStatus.type === 'success' ? 'bg-green-900/20 border-green-900/50 text-green-300' : 'bg-red-900/20 border-red-900/50 text-red-300'}`}>
                                 {importStatus.type === 'success' ? <Check size={16} /> : <AlertCircle size={16} />}
                                 {importStatus.message}
                             </div>
                        )}

                        <div className="pt-4 flex items-center gap-4">
                            <button
                                onClick={handleImportWorkflow}
                                disabled={importLoading}
                                className={`
                                    flex items-center gap-2 px-6 py-2.5 rounded font-medium text-white transition-all shadow-lg
                                    ${importLoading ? 'bg-gray-600 cursor-not-allowed' : 'bg-vscode-accent hover:bg-blue-600 hover:shadow-blue-900/20'}
                                `}
                            >
                                {importLoading ? 'Connecting...' : 'Load Spec & Authenticate'}
                                {!importLoading && <Play size={16} fill="currentColor" />}
                            </button>
                            
                            {loginSuccess && (
                                <button
                                    onClick={onContinue}
                                    className="flex items-center gap-2 px-6 py-2.5 bg-green-600 hover:bg-green-500 text-white rounded font-medium transition-all shadow-lg animate-in fade-in"
                                >
                                    Next: View Relationships
                                    <ArrowRight size={16} />
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Connection Status Summary */}
                <div className="bg-[#1e1e1e] border border-vscode-border rounded-lg p-6 opacity-70 hover:opacity-100 transition-opacity">
                    <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4">Connection Details</h2>
                    <div className="space-y-4">
                         <div className="flex justify-between items-center py-2 border-b border-gray-800">
                             <span className="text-gray-400 text-sm">Base URL</span>
                             <span className="text-white text-sm font-mono bg-black/20 px-2 py-1 rounded">{config.baseUrl}</span>
                         </div>
                         <div className="flex justify-between items-center py-2 border-b border-gray-800">
                             <span className="text-gray-400 text-sm">Spec Title</span>
                             <span className="text-white text-sm font-medium">{currentSpec.info.title}</span>
                         </div>
                         <div className="flex justify-between items-center py-2">
                             <span className="text-gray-400 text-sm">Auth Token</span>
                             <div className="flex items-center gap-2">
                                 {config.apiToken ? (
                                     <span className="flex items-center gap-1 text-green-400 text-xs font-bold bg-green-900/20 px-2 py-1 rounded border border-green-900/50">
                                         <Lock size={10} /> ACTIVE
                                     </span>
                                 ) : (
                                     <span className="text-gray-500 text-xs italic">Not authenticated</span>
                                 )}
                             </div>
                         </div>
                    </div>
                </div>
            </div>
        ) : (
            <div className="flex flex-col h-full animate-in slide-in-from-right-4 duration-300">
                <div className="flex-1 relative border border-vscode-border rounded-lg overflow-hidden flex flex-col bg-[#1e1e1e]">
                <textarea
                    className="flex-1 w-full h-full bg-[#1e1e1e] text-gray-300 font-mono text-sm p-4 resize-none focus:outline-none custom-scrollbar"
                    value={jsonInput}
                    onChange={(e) => setJsonInput(e.target.value)}
                    spellCheck={false}
                />
                </div>
                <div className="mt-4 flex justify-end">
                    <button
                        onClick={handleSaveSpec}
                        className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded font-medium transition-colors shadow-lg"
                    >
                        <Save size={18} />
                        Update Specification
                    </button>
                </div>
            </div>
        )}
      </div>
    </div>
  );
};

export default SpecEditor;