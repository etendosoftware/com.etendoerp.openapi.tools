export interface OpenApiSpec {
  openapi: string;
  info: {
    title: string;
    version: string;
    description?: string;
  };
  paths: Record<string, PathItem>;
  components?: {
    schemas?: Record<string, Schema>;
  };
}

export interface PathItem {
  get?: Operation;
  post?: Operation;
  put?: Operation;
  delete?: Operation;
  patch?: Operation;
  [key: string]: any;
}

export interface Operation {
  tags?: string[];
  summary?: string;
  description?: string;
  operationId?: string;
  parameters?: Parameter[];
  requestBody?: RequestBody;
  responses?: Record<string, any>;
}

export interface Parameter {
  name: string;
  in: 'query' | 'header' | 'path' | 'cookie';
  description?: string;
  required?: boolean;
  schema?: Schema;
}

export interface RequestBody {
  description?: string;
  required?: boolean;
  content?: Record<string, MediaType>;
}

export interface MediaType {
  schema?: Schema;
}

export interface Schema {
  type?: string;
  properties?: Record<string, Schema>;
  items?: Schema;
  required?: string[];
  enum?: string[];
  example?: any;
  description?: string;
  $ref?: string;
}

export interface EndpointSelection {
  path: string;
  method: string;
  operation: Operation;
}

export interface AppConfig {
  baseUrl: string;
  apiToken: string | null;
}

export interface ProjectFile {
  name: string;
  language: 'typescript' | 'json' | 'tsx';
  content: string;
}

export interface PreviewConfig {
  showChart: boolean;
  showStats: boolean;
}

export interface Node {
  id: string;
  label: string;
  fields: string[];
  x: number;
  y: number;
}

export interface Edge {
  id: string;
  source: string;
  target: string;
  label?: string;
}

export interface GraphData {
  nodes: Node[];
  edges: Edge[];
}
