import React from 'react';
import { Schema, Parameter } from '../types';
import { HelpCircle, Link as LinkIcon } from 'lucide-react';

interface DynamicFormProps {
  parameters?: Parameter[];
  requestBodySchema?: Schema;
  values: Record<string, any>;
  onChange: (key: string, value: any) => void;
  onLookup?: (key: string) => void;
}

const FieldLabel: React.FC<{ label: string; required?: boolean; description?: string }> = ({ label, required, description }) => (
  <div className="flex items-center gap-2 mb-1.5">
    <label className="text-sm font-medium text-gray-300">
      {label}
      {required && <span className="text-red-400 ml-1">*</span>}
    </label>
    {description && (
      <div className="group relative">
        <HelpCircle size={12} className="text-gray-500 cursor-help" />
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-black text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10 pointer-events-none">
          {description}
        </div>
      </div>
    )}
  </div>
);

const SchemaField: React.FC<{
  name: string;
  schema: Schema;
  value: any;
  onChange: (val: any) => void;
  required?: boolean;
  onLookup?: (key: string) => void;
}> = ({ name, schema, value, onChange, required, onLookup }) => {
  
  if (schema.enum) {
    return (
      <div className="mb-4">
        <FieldLabel label={name} required={required} description={schema.description} />
        <select
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          className="w-full bg-vscode-bg border border-vscode-border rounded px-3 py-2 text-sm text-vscode-text focus:border-vscode-accent focus:outline-none"
        >
          <option value="" disabled>Select {name}</option>
          {schema.enum.map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      </div>
    );
  }

  if (schema.type === 'boolean') {
    return (
      <div className="mb-4 flex items-center gap-3">
        <input
          type="checkbox"
          checked={!!value}
          onChange={(e) => onChange(e.target.checked)}
          className="w-4 h-4 rounded border-gray-600 bg-vscode-bg text-vscode-accent focus:ring-offset-vscode-bg focus:ring-vscode-accent"
        />
        <FieldLabel label={name} required={required} description={schema.description} />
      </div>
    );
  }

  if (schema.type === 'integer' || schema.type === 'number') {
    return (
      <div className="mb-4">
        <FieldLabel label={name} required={required} description={schema.description} />
        <input
          type="number"
          value={value || ''}
          onChange={(e) => onChange(Number(e.target.value))}
          placeholder={`Enter ${name}`}
          className="w-full bg-vscode-bg border border-vscode-border rounded px-3 py-2 text-sm text-vscode-text focus:border-vscode-accent focus:outline-none font-mono"
        />
      </div>
    );
  }

  // Default to text (with optional lookup)
  return (
    <div className="mb-4">
      <FieldLabel label={name} required={required} description={schema.description} />
      <div className="flex gap-2">
        <input
            type="text"
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder={`Enter ${name}`}
            className="flex-1 bg-vscode-bg border border-vscode-border rounded px-3 py-2 text-sm text-vscode-text focus:border-vscode-accent focus:outline-none"
        />
        {onLookup && (
            <button 
                onClick={() => onLookup(name)}
                className="px-3 bg-vscode-activityBar border border-vscode-border rounded hover:bg-vscode-highlight text-white transition-colors"
                title="Lookup Relations"
            >
                <LinkIcon size={14} />
            </button>
        )}
      </div>
    </div>
  );
};

const DynamicForm: React.FC<DynamicFormProps> = ({ parameters = [], requestBodySchema, values, onChange, onLookup }) => {
  return (
    <div className="space-y-6">
      {/* Parameters Section */}
      {parameters.length > 0 && (
        <div className="bg-vscode-activityBar/30 p-4 rounded-lg border border-vscode-border">
          <h3 className="text-xs uppercase font-bold text-gray-500 mb-4 tracking-wider">URL Parameters & Headers</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
            {parameters.map((param) => (
              <SchemaField
                key={param.name}
                name={param.name}
                schema={param.schema || { type: 'string' }}
                required={param.required}
                value={values[param.name]}
                onChange={(val) => onChange(param.name, val)}
                onLookup={onLookup}
              />
            ))}
          </div>
        </div>
      )}

      {/* Request Body Section */}
      {requestBodySchema && requestBodySchema.properties && (
        <div className="bg-vscode-activityBar/30 p-4 rounded-lg border border-vscode-border">
          <h3 className="text-xs uppercase font-bold text-gray-500 mb-4 tracking-wider">Request Body (JSON)</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
            {Object.entries(requestBodySchema.properties).map(([key, schema]) => {
                const isRequired = requestBodySchema.required?.includes(key);
                return (
                  <SchemaField
                    key={key}
                    name={key}
                    schema={schema}
                    required={isRequired}
                    value={values[key]}
                    onChange={(val) => onChange(key, val)}
                    onLookup={onLookup}
                  />
                );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default DynamicForm;