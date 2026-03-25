import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { swagger } from "@elysiajs/swagger";
import { db } from "./db";
import { lenses } from "./db/schema";
import { eq } from "drizzle-orm";

const app = new Elysia()
  .use(cors())
  .use(swagger({
    documentation: {
      info: {
        title: "Catalog Service API",
        version: "1.0.0",
        description: "API untuk mengelola data lensa kamera",
      },
      tags: [
        { name: "Lenses", description: "Operasi terkait lensa kamera" },
        { name: "Health", description: "Health check endpoints" },
      ],
    },
  }))
  .get("/api/lenses", async () => {
    return db.select().from(lenses);
  }, {
    detail: {
      summary: "Get all lenses",
      description: "Mengambil semua data lensa yang tersedia untuk disewa",
      tags: ["Lenses"],
      responses: {
        200: {
          description: "List of lenses",
          content: {
            "application/json": {
              example: [
                {
                  id: "550e8400-e29b-41d4-a716-446655440000",
                  modelName: "Summilux-M 35mm f/1.4 ASPH.",
                  manufacturerName: "Leica",
                  minFocalLength: 35,
                  maxFocalLength: 35,
                  maxAperture: "1.4",
                  mountType: "Leica M",
                  dayPrice: "450000.00",
                  weekendPrice: "750000.00",
                  description: "A legendary 35mm lens renowned for its rendering and character.",
                },
              ],
            },
          },
        },
      },
    },
  })
  .get("/api/lenses/:id", async ({ params }) => {
    const results = await db
      .select()
      .from(lenses)
      .where(eq(lenses.id, params.id));
    if (!results[0]) {
      return new Response(JSON.stringify({ error: "Lens not found" }), {
        status: 404,
      });
    }
    return results[0];
  }, {
    detail: {
      summary: "Get lens by ID",
      description: "Mengambil detail lensa berdasarkan UUID",
      tags: ["Lenses"],
      parameters: [
        {
          name: "id",
          in: "path",
          required: true,
          description: "UUID lensa",
          schema: { type: "string", format: "uuid" },
        },
      ],
      responses: {
        200: { description: "Lens details" },
        404: { description: "Lens not found" },
      },
    },
  })
  .get("/health", () => ({ status: "ok", service: "catalog-service" }), {
    detail: {
      summary: "Health check",
      description: "Endpoint untuk memeriksa kesehatan service",
      tags: ["Health"],
      responses: {
        200: {
          description: "Service healthy",
          content: {
            "application/json": {
              example: { status: "ok", service: "catalog-service" },
            },
          },
        },
      },
    },
  })
  .listen(3001);

console.log(`Catalog Service running on port ${app.server?.port}`);
console.log(`Swagger UI: http://localhost:${app.server?.port}/swagger`);
