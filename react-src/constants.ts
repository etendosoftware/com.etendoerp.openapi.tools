import { OpenApiSpec } from './types';

export const SAMPLE_SPEC: OpenApiSpec = {
  openapi: "3.0.0",
  info: {
    title: "Pet Store API",
    version: "1.0.0",
    description: "A sample API that mimics a pet store logic for demonstration purposes."
  },
  paths: {
    "/pets": {
      get: {
        tags: ["Pets"],
        summary: "List all pets",
        operationId: "listPets",
        parameters: [
          {
            name: "limit",
            in: "query",
            description: "How many items to return at one time (max 100)",
            required: false,
            schema: {
              type: "integer",
              description: "Limit items"
            }
          },
          {
            name: "tags",
            in: "query",
            description: "Filter by tags",
            schema: {
              type: "array",
              items: { type: "string" }
            }
          }
        ],
        responses: {
          "200": { description: "A paged array of pets" }
        }
      },
      post: {
        tags: ["Pets"],
        summary: "Create a pet",
        operationId: "createPet",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name", "type"],
                properties: {
                  name: { type: "string" },
                  type: { type: "string", enum: ["dog", "cat", "bird", "fish"] },
                  age: { type: "integer" },
                  isVaccinated: { type: "boolean" }
                }
              }
            }
          }
        },
        responses: {
          "201": { description: "Null response" }
        }
      }
    },
    "/pets/{petId}": {
      get: {
        tags: ["Pets"],
        summary: "Info for a specific pet",
        operationId: "showPetById",
        parameters: [
          {
            name: "petId",
            in: "path",
            required: true,
            description: "The id of the pet to retrieve",
            schema: { type: "string" }
          }
        ],
        responses: {
          "200": { description: "Expected response to a valid request" }
        }
      },
      delete: {
        tags: ["Pets"],
        summary: "Delete a pet",
        parameters: [
          {
            name: "petId",
            in: "path",
            required: true,
            schema: { type: "string" }
          }
        ],
        responses: {
          "204": { description: "Deleted" }
        }
      }
    },
    "/orders": {
      post: {
        tags: ["Orders"],
        summary: "Place an order",
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  petId: { type: "string" },
                  quantity: { type: "integer" },
                  shipDate: { type: "string" },
                  status: { type: "string", enum: ["placed", "approved", "delivered"] },
                  complete: { type: "boolean" }
                }
              }
            }
          }
        },
        responses: {
          "200": { description: "successful operation" }
        }
      }
    },
     "/user/login": {
      get: {
        tags: ["User"],
        summary: "Logs user into the system",
        parameters: [
          {
            name: "username",
            in: "query",
            required: true,
            schema: { type: "string" }
          },
          {
            name: "password",
            in: "query",
            required: true,
            schema: { type: "string" }
          }
        ],
        responses: {
          "200": { description: "successful operation" }
        }
      }
    }
  }
};
