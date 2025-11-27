# Project Overview for AI Agents

This document provides a high-level overview of the project structure and key components for AI agents analyzing or modifying this codebase.

## Project Context

This project is an **Etendo ERP module** (`com.etendoerp.openapi.tools`) that contains a **React application** designed to act as a "Headless API Assistant". Its primary purpose is to consume Etendo's OpenAPI specifications and provide visualization, documentation, and code generation capabilities.

## Directory Structure

### Root Directory (`/`)
- `react-src/`: Contains the source code for the React application. This is the main working directory for frontend development.
- `web/com.etendoerp.openapi.tools/`: The target directory for the production build. Etendo serves static content from this location.
- `src-db/`: Standard Etendo database source directory (contains module definition).

### React Source (`react-src/`)
This is a standard Vite + React + TypeScript project.

- **`App.tsx`**: The main entry point and layout component. It manages the global state (OpenAPI spec, configuration, active view) and handles routing between the different tools (Setup, Viewer, ERD, Generator).
- **`types.ts`**: Contains the TypeScript interfaces for the application, including the `OpenApiSpec` structure, `AppConfig`, and component props. **Refer to this file to understand the data models.**
- **`constants.ts`**: Holds constant values, such as the default `SAMPLE_SPEC` used for demonstration.
- **`vite.config.ts`**: Configuration for the Vite build tool. It is set up to output the build to `../web/com.etendoerp.openapi.tools/viewer` and use a relative base path (`./`).

#### `components/`
Contains the UI components for the application's features:

- **`SpecEditor.tsx`**: Handles the "Setup Connection" view. It manages the input of the OpenAPI URL, authentication (Basic Auth & Token retrieval), and parsing of the JSON spec.
- **`Sidebar.tsx`**: The navigation sidebar for the "Spec Viewer", displaying a list of API endpoints grouped by tags.
- **`EndpointViewer.tsx`**: Displays the details of a selected API endpoint (parameters, request body, responses).
- **`ERDViewer.tsx`**: Renders the Entity Relationship Diagram using `reactflow`. It transforms the OpenAPI schemas into nodes and edges.
- **`AppGenerator.tsx`**: The "Project Explorer" view. It displays the generated file structure and allows users to preview the code.
- **`GeneratedAppPreview.tsx`**: A component to render a live preview of the generated React application (if applicable).

#### `utils/`
Contains the core logic for processing data:

- **`openapiUtils.ts`**: Helper functions for validating and parsing the OpenAPI JSON.
- **`codeGenerator.ts`**: The engine for generating the React/TypeScript project structure. It takes the `OpenApiSpec` and produces a list of virtual files (`ProjectFile[]`) representing a complete client application.

## Key Workflows

1.  **Initialization**: The app starts with a default sample spec. It checks for a `?spec=` URL parameter to pre-fill the connection URL.
2.  **Connection**: The user provides an OpenAPI URL. `SpecEditor` fetches the JSON, validates it, and attempts to authenticate against `/sws/login`.
3.  **Visualization**: Once a spec is loaded, the `App` component distributes the `OpenApiSpec` object to `Sidebar`, `ERDViewer`, and `AppGenerator`.
4.  **Code Generation**: `AppGenerator` uses `codeGenerator.ts` to dynamically create a virtual file system based on the current spec. This happens in real-time or on-demand.

## Development Guidelines

- **State Management**: Most state is lifted to `App.tsx` to be shared across views.
- **Styling**: The project uses **Tailwind CSS** with a custom configuration to match a VS Code-like aesthetic (`bg-vscode-bg`, `text-vscode-text`, etc.).
- **Icons**: `lucide-react` is used for iconography.
