import { OpenApiSpec, Operation, EndpointSelection, Schema } from '../types';

export const getMethods = (pathItem: any) => {
  const methods = ['get', 'post', 'put', 'delete', 'patch', 'options', 'head'];
  return Object.keys(pathItem).filter((key) => methods.includes(key));
};

export const groupEndpointsByTag = (spec: OpenApiSpec) => {
  const groups: Record<string, EndpointSelection[]> = {};

  if (!spec.paths) return groups;

  Object.entries(spec.paths).forEach(([path, pathItem]) => {
    getMethods(pathItem).forEach((method) => {
      const operation: Operation = pathItem[method];
      const tag = operation.tags && operation.tags.length > 0 ? operation.tags[0] : 'General';
      
      if (!groups[tag]) {
        groups[tag] = [];
      }
      
      groups[tag].push({
        path,
        method,
        operation
      });
    });
  });

  return groups;
};

export const getColorForMethod = (method: string) => {
  switch (method.toLowerCase()) {
    case 'get': return 'text-green-400';
    case 'post': return 'text-yellow-400';
    case 'put': return 'text-blue-400';
    case 'delete': return 'text-red-400';
    case 'patch': return 'text-purple-400';
    default: return 'text-gray-400';
  }
};

export const getBgColorForMethod = (method: string) => {
    switch (method.toLowerCase()) {
      case 'get': return 'bg-green-900/30 border-green-700/50';
      case 'post': return 'bg-yellow-900/30 border-yellow-700/50';
      case 'put': return 'bg-blue-900/30 border-blue-700/50';
      case 'delete': return 'bg-red-900/30 border-red-700/50';
      default: return 'bg-gray-800 border-gray-700';
    }
  };

export const isValidOpenApiSpec = (json: string): { valid: boolean; spec?: OpenApiSpec; error?: string } => {
  try {
    const parsed = JSON.parse(json);
    if (!parsed.openapi && !parsed.swagger) {
      return { valid: false, error: "Missing 'openapi' or 'swagger' version field." };
    }
    if (!parsed.info || !parsed.paths) {
      return { valid: false, error: "Missing 'info' or 'paths' sections." };
    }
    return { valid: true, spec: parsed as OpenApiSpec };
  } catch (e: any) {
    return { valid: false, error: e.message };
  }
};

// --- Shared Schema & Column Logic ---

export const resolveSchema = (schema: Schema | undefined, spec: OpenApiSpec): Schema | undefined => {
  if (!schema) return undefined;
  if (schema.$ref) {
    const refName = schema.$ref.split('/').pop();
    if (refName && spec.components?.schemas?.[refName]) {
      return spec.components.schemas[refName];
    }
  }
  return schema;
};

export const filterAndSortColumns = (cols: string[]): string[] => {
    // Priority fields to show first
    const highPriority = ['_identifier', 'name', 'title', 'username', 'email', 'status', 'documentNo', 'searchKey', 'businessPartner', 'product'];
    // Fields to hide usually or put at end
    const lowPriority = ['id', '$ref', 'password', 'active', 'client', 'organization', 'creationDate', 'createdBy', 'updated', 'updatedBy'];
    
    // Sort logic
    return cols.sort((a, b) => {
        const aP = highPriority.indexOf(a) !== -1 ? highPriority.indexOf(a) : 100;
        const bP = highPriority.indexOf(b) !== -1 ? highPriority.indexOf(b) : 100;
        
        if (aP !== bP) return aP - bP;

        const aL = lowPriority.includes(a);
        const bL = lowPriority.includes(b);
        if (aL && !bL) return 1;
        if (!aL && bL) return -1;

        return 0;
    });
};

export const getColumnsFromOperation = (op: Operation | undefined, spec: OpenApiSpec): string[] => {
  if (!op || !op.responses) return [];
  
  // Try to find success response
  const successRes = op.responses['200'] || op.responses['201'];
  if (!successRes) return [];

  const content = successRes.content?.['application/json'];
  if (!content || !content.schema) return [];

  let schema = content.schema;
  
  // 1. Resolve top level ref if exists
  schema = resolveSchema(schema, spec) || schema;

  // 2. Handle Wrapper Object (e.g. { response: { data: [...] } }) - Common in Etendo/Openbravo
  if (schema.type === 'object' && schema.properties) {
      // Check for 'response' -> 'data' pattern
      if (schema.properties['response']) {
          const responseSchema = resolveSchema(schema.properties['response'], spec);
          if (responseSchema && responseSchema.properties && responseSchema.properties['data']) {
              const dataSchema = resolveSchema(responseSchema.properties['data'], spec);
              if (dataSchema && dataSchema.type === 'array' && dataSchema.items) {
                  const itemSchema = resolveSchema(dataSchema.items, spec);
                  if (itemSchema && itemSchema.properties) {
                      return filterAndSortColumns(Object.keys(itemSchema.properties));
                  }
              }
          }
      }
      
      // Check for direct 'data' array
      if (schema.properties['data']) {
          const dataSchema = resolveSchema(schema.properties['data'], spec);
           if (dataSchema && dataSchema.type === 'array' && dataSchema.items) {
                const itemSchema = resolveSchema(dataSchema.items, spec);
                if (itemSchema && itemSchema.properties) {
                    return filterAndSortColumns(Object.keys(itemSchema.properties));
                }
           }
      }
      
      // Check if any property is an array (Generic Paging)
      for (const [key, prop] of Object.entries(schema.properties)) {
          const property = prop as Schema;
          if (property.type === 'array' && property.items) {
             const itemSchema = resolveSchema(property.items, spec);
             if (itemSchema && itemSchema.properties) {
               return filterAndSortColumns(Object.keys(itemSchema.properties));
             }
          }
      }
  }

  // 3. Handle Arrays directly
  if (schema.type === 'array' && schema.items) {
    const itemSchema = resolveSchema(schema.items, spec);
    if (itemSchema && itemSchema.properties) {
      return filterAndSortColumns(Object.keys(itemSchema.properties));
    }
  }

  return [];
};