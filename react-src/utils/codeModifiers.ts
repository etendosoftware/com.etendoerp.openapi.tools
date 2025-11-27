import { ProjectFile, PreviewConfig } from '../types';

export const applyAIModification = (
  files: ProjectFile[],
  intent: string,
  previewConfig: PreviewConfig,
  activeFileName?: string
): { files: ProjectFile[]; previewConfig: PreviewConfig; message: string } => {
  const newFiles = [...files];
  const lowIntent = intent.toLowerCase();

  // Helper to determine targets
  // If activeFileName is provided and valid, target only that.
  // Otherwise, fallback to global heuristics (e.g. all pages).
  const getTargetFiles = (filterFn: (f: ProjectFile) => boolean) => {
    if (activeFileName) {
        const active = newFiles.find(f => f.name === activeFileName);
        // Only return if it matches filter (e.g. don't try to add chart to api.ts)
        if (active && filterFn(active)) return [active];
    }
    // Global fallback
    return newFiles.filter(filterFn);
  };

  const isPageOrComp = (f: ProjectFile) => f.name.endsWith('.tsx') && !f.name.includes('Layout');

  // 1. ADD CHART LOGIC
  if (lowIntent.includes('chart') || lowIntent.includes('graph')) {
    const targets = getTargetFiles(f => f.name.startsWith('pages/') && f.name.endsWith('.tsx'));
    let modifiedCount = 0;

    targets.forEach(file => {
      if (file.content.includes('BarChart')) return;

      const importStatement = `import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';`;
      if (!file.content.includes('recharts')) {
         file.content = file.content.replace(`import { Loader2`, `${importStatement}\nimport { Loader2`);
      }

      const chartJSX = `
      {/* Dynamic Chart Section added by AI */}
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 mb-6 animate-in slide-in-from-top-2">
        <h3 className="text-lg font-semibold text-gray-700 mb-4">Analytics Visualization</h3>
        <div className="h-64 w-full">
           <ResponsiveContainer width="100%" height="100%">
             <BarChart data={data.slice(0, 10)}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey={columns[0] || 'name'} axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey={columns[2] || 'value'} fill="#8884d8" radius={[4, 4, 0, 0]} name="Count" />
             </BarChart>
           </ResponsiveContainer>
        </div>
      </div>
      `;
      
      file.content = file.content.replace(`<div className="bg-white rounded-lg shadow-sm`, `${chartJSX}\n      <div className="bg-white rounded-lg shadow-sm`);
      modifiedCount++;
    });

    if (modifiedCount > 0) {
      return {
        files: newFiles,
        previewConfig: { ...previewConfig, showChart: true }, // Enable globally for preview to catch it
        message: activeFileName 
            ? `I've added a Chart specifically to ${activeFileName}.`
            : `I've added a Bar Chart to ${modifiedCount} pages.`
      };
    }
  }

  // 2. ADD STATS / KPI LOGIC
  if (lowIntent.includes('count') || lowIntent.includes('total') || lowIntent.includes('stat') || lowIntent.includes('kpi')) {
      const targets = getTargetFiles(f => f.name.startsWith('pages/') && f.name.endsWith('.tsx'));
      let modifiedCount = 0;

      targets.forEach(file => {
        if (file.content.includes('Total Records')) return;

        const kpiJSX = `
        {/* KPI Section added by AI */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
           <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 flex flex-col border-l-4 border-l-blue-500">
              <span className="text-sm text-gray-500 font-medium uppercase tracking-wider">Total Records</span>
              <span className="text-3xl font-bold text-gray-800 mt-1">{data.length}</span>
           </div>
           <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 flex flex-col border-l-4 border-l-green-500">
              <span className="text-sm text-gray-500 font-medium uppercase tracking-wider">Active</span>
              <span className="text-3xl font-bold text-green-600 mt-1">{data.length > 0 ? Math.floor(data.length * 0.8) : 0}</span>
           </div>
           <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 flex flex-col border-l-4 border-l-amber-500">
              <span className="text-sm text-gray-500 font-medium uppercase tracking-wider">Pending</span>
              <span className="text-3xl font-bold text-amber-500 mt-1">{data.length > 0 ? Math.floor(data.length * 0.2) : 0}</span>
           </div>
        </div>
        `;

        file.content = file.content.replace(`<div className="bg-white rounded-lg shadow-sm`, `${kpiJSX}\n      <div className="bg-white rounded-lg shadow-sm`);
        modifiedCount++;
      });

      if (modifiedCount > 0) {
        return {
          files: newFiles,
          previewConfig: { ...previewConfig, showStats: true },
          message: activeFileName
            ? `I've injected KPI cards into ${activeFileName}.`
            : `I've injected KPI cards into ${modifiedCount} pages.`
        };
      }
  }

  // 3. GENERIC TEXT CHANGE (Heuristic: "Change title to X")
  if (lowIntent.includes('title')) {
      const targets = getTargetFiles(isPageOrComp);
      let modifiedCount = 0;
      
      // Extract title "change title to [Something]"
      const match = lowIntent.match(/title\s+to\s+["']?([^"']+)["']?/);
      if (match && match[1]) {
          const newTitle = match[1];
          targets.forEach(file => {
             // Look for h2 or h1 tag
             if (file.content.match(/<h[12][^>]*>.*?<\/h[12]>/)) {
                 file.content = file.content.replace(/(<h[12][^>]*>)(.*?)(<\/h[12]>)/, `$1${newTitle}$3`);
                 modifiedCount++;
             }
          });
          
          if (modifiedCount > 0) {
              return {
                  files: newFiles,
                  previewConfig,
                  message: `Updated the title to "${newTitle}" in ${modifiedCount} file(s).`
              };
          }
      }
  }

  // 4. ADD BUTTON (Heuristic: "Add button [Label]")
  if (lowIntent.includes('add button')) {
      const targets = getTargetFiles(isPageOrComp);
      let modifiedCount = 0;
      
      const match = lowIntent.match(/button\s+["']?([^"']+)["']?/);
      const label = match ? match[1] : 'New Action';

      targets.forEach(file => {
          // Add near existing buttons
          const btnJSX = `<button className="px-3 py-1 bg-purple-600 text-white rounded text-sm hover:bg-purple-700 ml-2">${label}</button>`;
          if (file.content.includes('</button>')) {
              file.content = file.content.replace('</button>', `</button>\n          ${btnJSX}`);
              modifiedCount++;
          }
      });

      if (modifiedCount > 0) {
          return {
              files: newFiles,
              previewConfig,
              message: `Added a "${label}" button to ${modifiedCount} file(s).`
          };
      }
  }

  return {
    files,
    previewConfig,
    message: "I couldn't identify a specific code modification. Try selecting a file and asking to 'add a chart', 'add stats', or 'change title to X'."
  };
};