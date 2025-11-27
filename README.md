# Etendo Module: Headless API Assistant
**Module ID:** `com.etendoerp.openapi.tools`

This Etendo ERP module contains a React-based tool designed to interact with Etendo's OpenAPI specifications. It provides a suite of tools to visualize, explore, and generate code based on your Etendo API definitions.

## Features

- **Setup Connection**: Easily connect to an Etendo instance by providing the OpenAPI definition URL. Supports Basic Authentication and automatic login to retrieve tokens.
- **Spec Viewer**: A comprehensive explorer for your OpenAPI endpoints, allowing you to inspect paths, methods, parameters, and responses.
- **ER Diagram**: Visualizes the relationships between your entities based on the OpenAPI schema, helping you understand the data model.
- **Project Explorer (Code Generator)**: Automatically generates a React/TypeScript project structure (including API clients, hooks, and UI components) tailored to your specific API definition.

## Project Structure

The source code is located in the `react-src` directory.

- `components/`: Contains the React components for the different views (Sidebar, SpecEditor, ERDViewer, etc.).
- `utils/`: Utility functions for parsing OpenAPI specs (`openapiUtils.ts`) and generating code (`codeGenerator.ts`).
- `types.ts`: TypeScript definitions for the application state and OpenAPI structures.

## Getting Started

### Prerequisites

- Node.js (v16 or higher recommended)
- npm or yarn

### Installation

1. Navigate to the `react-src` directory:
   ```bash
   cd react-src
   ```
2. Install dependencies:
   ```bash
   npm install
   ```

### Development

To run the application locally in development mode:

```bash
npm run dev
```

The application will be available at `http://localhost:3000`.

### Build

To build the application for production (deployment to Etendo):

```bash
npm run build
```

The build artifacts will be generated in `../web/com.etendoerp.openapi.tools/viewer`.

## Configuration

- **Vite Config**: `vite.config.ts` handles the build configuration, including the output directory and base path.
- **Tailwind CSS**: Used for styling, configured in `tailwind.config.js`.
