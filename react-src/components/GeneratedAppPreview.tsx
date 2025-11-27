import React, { useState, useMemo, useEffect, useRef } from 'react';
import { OpenApiSpec, AppConfig, ProjectFile, PreviewConfig } from '../types';
import { Layout, Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import * as Recharts from 'recharts';
import * as Lucide from 'lucide-react';
import { cleanName } from '../utils/codeGenerator';

interface GeneratedAppPreviewProps {
  spec: OpenApiSpec;
  config: AppConfig;
  previewConfig?: PreviewConfig;
  files?: ProjectFile[];
}

declare global {
  interface Window {
    Babel: any;
  }
}

const GeneratedAppPreview: React.FC<GeneratedAppPreviewProps> = ({ spec, config, files = [] }) => {
  // Extract Tags for Navigation
  const tags = useMemo(() => {
    const t = new Set<string>();
    if (spec.paths) {
      Object.values(spec.paths).forEach(methods => {
        Object.values(methods).forEach((op: any) => {
          if (op.tags && op.tags.length > 0) t.add(op.tags[0]);
        });
      });
    }
    return Array.from(t);
  }, [spec]);

  const [activePage, setActivePage] = useState<string>(tags[0] || 'Home');
  const [ComponentToRender, setComponentToRender] = useState<React.ComponentType | null>(null);
  const [compilerError, setCompilerError] = useState<string | null>(null);

  // --- API PROXY GENERATOR ---
  // Creates a mock 'api' object that mirrors what api.ts exports, but calls real fetch
  const apiProxy = useMemo(() => {
      const proxy: Record<string, Function> = {};
      
      if (spec.paths) {
          Object.entries(spec.paths).forEach(([path, methods]) => {
              Object.entries(methods).forEach(([method, op]: [string, any]) => {
                  const fnName = op.operationId || `${method}${path.replace(/[\/{}]/g, '_')}`;
                  
                  // The dynamic function that the generated code calls
                  proxy[fnName] = async (params: any = {}, bodyData: any) => {
                      let url = `${config.baseUrl}${path}`;
                      
                      // Replace path params
                      Object.keys(params).forEach(key => {
                          if (url.includes(`{${key}}`)) {
                              url = url.replace(`{${key}}`, params[key]);
                          }
                      });

                      // Construct Query String
                      const urlObj = new URL(url);
                      // Simple check: if param was not path param, treat as query (simplified)
                      Object.keys(params).forEach(key => {
                          if (!path.includes(`{${key}}`)) {
                              urlObj.searchParams.append(key, String(params[key]));
                          }
                      });

                      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
                      if (config.apiToken) headers['Authorization'] = `Bearer ${config.apiToken}`;

                      const response = await fetch(urlObj.toString(), {
                          method: method.toUpperCase(),
                          headers,
                          body: (method !== 'get' && method !== 'head' && bodyData) ? JSON.stringify(bodyData) : undefined
                      });

                      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
                      return response.json();
                  };

                  // Backup name generation for "get[Tag]" used in templates
                  const tag = op.tags?.[0];
                  if (tag && method === 'get') {
                      const fallbackName = `get${cleanName(tag)}`;
                      if (!proxy[fallbackName]) {
                           proxy[fallbackName] = proxy[fnName];
                      }
                  }
              });
          });
      }
      return proxy;
  }, [spec, config]);


  // --- RUNTIME COMPILER ---
  useEffect(() => {
      if (!activePage || !files.length || !window.Babel) return;
      
      const pageFileName = `pages/${cleanName(activePage)}.tsx`;
      const file = files.find(f => f.name === pageFileName);

      if (!file) {
          setComponentToRender(null);
          return;
      }

      try {
          // 1. Prepare Code
          let code = file.content;
          let destructuring = '';

          // 2. Extract Imports to generate destructurings (Dependency Injection)
          
          // React Hooks
          // We blindly inject common hooks because parsing specific named imports from 'react' mixed with default is tricky via regex
          destructuring += `const { useState, useEffect, useMemo, useCallback, useRef, useContext } = React;\n`;

          // Parse Lucide imports (Handle multi-line imports)
          const lucideMatch = code.match(/import\s+\{([\s\S]*?)\}\s+from\s+['"]lucide-react['"]/);
          if (lucideMatch) {
              const imports = lucideMatch[1].replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
              destructuring += `const { ${imports} } = Lucide;\n`;
          }

          // Parse Recharts imports
          const rechartsMatch = code.match(/import\s+\{([\s\S]*?)\}\s+from\s+['"]recharts['"]/);
          if (rechartsMatch) {
               const imports = rechartsMatch[1].replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
              destructuring += `const { ${imports} } = Recharts;\n`;
          }

          // Remove all import lines from source (Handle multi-line)
          code = code.replace(/import\s+[\s\S]*?from\s+['"].*?['"];?/g, '');
          
          // Find component name being exported
          let componentName = 'Page';
          const exportConstMatch = code.match(/export const (\w+)/);
          const exportDefaultFuncMatch = code.match(/export default function (\w+)/);
          
          if (exportConstMatch) {
              componentName = exportConstMatch[1];
          } else if (exportDefaultFuncMatch) {
              componentName = exportDefaultFuncMatch[1];
          }

          // Remove 'export' keywords to prevent syntax errors in function body
          code = code.replace(/export default function/g, 'function');
          code = code.replace(/export const/g, 'const');
          code = code.replace(/export default/g, '');
          
          // Combine: Destructuring + Code (NO RETURN YET to satisfy Babel Parser)
          code = `${destructuring}\n${code}`;

          // 3. Transpile TSX -> JS with TypeScript preset
          const transpiled = window.Babel.transform(code, {
              presets: ['react', 'env', 'typescript'], 
              filename: 'dynamic.tsx'
          }).code;
          
          // 4. Append Return statement for the Function constructor
          // This ensures Babel doesn't see a top-level return
          const finalCode = `${transpiled}\nreturn ${componentName};`;

          // 5. Create Scope & Evaluate
          // We wrap in a function that takes dependencies
          const createComponent = new Function('React', 'api', 'Lucide', 'Recharts', finalCode);
          
          // Execute to get the React Component
          const GeneratedComponent = createComponent(React, apiProxy, Lucide, Recharts);
          
          setComponentToRender(() => GeneratedComponent);
          setCompilerError(null);

      } catch (err: any) {
          console.error("Runtime Compilation Error:", err);
          setCompilerError(err.message);
          setComponentToRender(null);
      }

  }, [activePage, files, apiProxy]);

  return (
    <div className="flex h-full bg-gray-50 font-sans text-slate-800 relative">
      
      {/* Sidebar (App Shell Simulation) */}
      <aside className="w-56 bg-slate-900 text-slate-300 flex flex-col shrink-0">
        <div className="h-14 flex items-center px-5 font-bold text-white text-lg tracking-tight border-b border-slate-800 gap-2">
           <div className="w-6 h-6 bg-blue-600 rounded flex items-center justify-center">
             <Layout size={14} className="text-white" />
           </div>
           Dashboard
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
           {tags.map(tag => (
             <button
                key={tag}
                onClick={() => setActivePage(tag)}
                className={`w-full flex items-center px-3 py-2.5 rounded-md text-sm transition-all duration-200 ${
                  activePage === tag 
                  ? 'bg-blue-600 text-white shadow-md' 
                  : 'hover:bg-slate-800 hover:pl-4'
                }`}
             >
                <span className="capitalize font-medium">{tag}</span>
             </button>
           ))}
        </nav>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 bg-gray-100">
        <header className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-6 shadow-sm z-10">
            <div className="font-semibold text-gray-700 capitalize flex items-center gap-2">
                <span className="text-gray-400 font-normal">Pages /</span> {activePage}
            </div>
            <div className="flex items-center gap-3">
                 {config.apiToken && <span className="text-[10px] text-green-600 bg-green-100 px-2 py-0.5 rounded border border-green-200 uppercase font-bold tracking-wider">Auth Active</span>}
                 <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-bold text-xs shadow-inner border-2 border-white">
                    JS
                </div>
            </div>
        </header>

        <div className="flex-1 overflow-auto p-8 relative">
            {compilerError ? (
                <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-red-700">
                    <h3 className="font-bold flex items-center gap-2 mb-2"><AlertCircle /> Compilation Error</h3>
                    <pre className="text-xs bg-red-100 p-4 rounded overflow-auto font-mono">
                        {compilerError}
                    </pre>
                    <p className="mt-4 text-sm">Review the generated code in the "Code" tab for syntax errors.</p>
                </div>
            ) : ComponentToRender ? (
                <div className="animate-in fade-in duration-300">
                   <ComponentToRender />
                </div>
            ) : (
                <div className="flex items-center justify-center h-64 text-gray-400 gap-2">
                    <Loader2 className="animate-spin" />
                    <span>Compiling runtime...</span>
                </div>
            )}
        </div>
      </main>
    </div>
  );
};

export default GeneratedAppPreview;