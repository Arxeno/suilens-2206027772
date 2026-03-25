import { Elysia, t } from "elysia";
import { cors } from "@elysiajs/cors";
import { swagger } from "@elysiajs/swagger";
import { db } from "./db";
import { orders } from "./db/schema";
import { eq } from "drizzle-orm";
import { publishEvent } from "./events";

const CATALOG_SERVICE_URL =
  process.env.CATALOG_SERVICE_URL || "http://localhost:3001";

interface CatalogLens {
  id: string;
  modelName: string;
  manufacturerName: string;
  dayPrice: string;
}

const app = new Elysia()
  .use(cors())
  .use(swagger({
    documentation: {
      info: {
        title: "Order Service API",
        version: "1.0.0",
        description: "API untuk mengelola pemesanan rental lensa",
      },
      tags: [
        { name: "Orders", description: "Operasi terkait pemesanan" },
        { name: "Health", description: "Health check endpoints" },
      ],
    },
  }))
  .post(
    "/api/orders",
    async ({ body }) => {
      const lensResponse = await fetch(
        `${CATALOG_SERVICE_URL}/api/lenses/${body.lensId}`,
      );
      if (!lensResponse.ok) {
        return new Response(JSON.stringify({ error: "Lens not found" }), {
          status: 404,
        });
      }
      const lens = (await lensResponse.json()) as CatalogLens;

      const start = new Date(body.startDate);
      const end = new Date(body.endDate);
      const days = Math.ceil(
        (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24),
      );
      if (days <= 0) {
        return new Response(
          JSON.stringify({ error: "End date must be after start date" }),
          { status: 400 },
        );
      }
      const totalPrice = (days * parseFloat(lens.dayPrice)).toFixed(2);

      const [order] = await db
        .insert(orders)
        .values({
          customerName: body.customerName,
          customerEmail: body.customerEmail,
          lensId: body.lensId,
          lensSnapshot: {
            modelName: lens.modelName,
            manufacturerName: lens.manufacturerName,
            dayPrice: lens.dayPrice,
          },
          startDate: start,
          endDate: end,
          totalPrice,
        })
        .returning();
      if (!order) {
        return new Response(
          JSON.stringify({ error: "Failed to create order" }),
          { status: 500 },
        );
      }

      await publishEvent("order.placed", {
        orderId: order.id,
        customerName: body.customerName,
        customerEmail: body.customerEmail,
        lensName: lens.modelName,
      });

      return new Response(JSON.stringify(order), { status: 201 });
    },
    {
      body: t.Object({
        customerName: t.String({ description: "Nama customer" }),
        customerEmail: t.String({ format: "email", description: "Email customer" }),
        lensId: t.String({ format: "uuid", description: "ID lensa yang dipesan" }),
        startDate: t.String({ description: "Tanggal mulai sewa (YYYY-MM-DD)" }),
        endDate: t.String({ description: "Tanggal selesai sewa (YYYY-MM-DD)" }),
      }),
      detail: {
        summary: "Create new order",
        description: "Membuat pemesanan rental lensa baru. Service akan mengambil data lensa dari Catalog Service dan menghitung total harga berdasarkan durasi sewa.",
        tags: ["Orders"],
        requestBody: {
          content: {
            "application/json": {
              example: {
                customerName: "Budi Santoso",
                customerEmail: "budi@example.com",
                lensId: "550e8400-e29b-41d4-a716-446655440000",
                startDate: "2025-03-01",
                endDate: "2025-03-05",
              },
            },
          },
        },
        responses: {
          201: { description: "Order created successfully" },
          404: { description: "Lens not found" },
          400: { description: "Invalid date range" },
          500: { description: "Failed to create order" },
        },
      },
    },
  )
  .get("/api/orders", async () => db.select().from(orders), {
    detail: {
      summary: "Get all orders",
      description: "Mengambil semua data pemesanan",
      tags: ["Orders"],
      responses: {
        200: { description: "List of orders" },
      },
    },
  })
  .get("/api/orders/:id", async ({ params }) => {
    const results = await db
      .select()
      .from(orders)
      .where(eq(orders.id, params.id));
    if (!results[0]) {
      return new Response(JSON.stringify({ error: "Order not found" }), {
        status: 404,
      });
    }
    return results[0];
  }, {
    detail: {
      summary: "Get order by ID",
      description: "Mengambil detail pemesanan berdasarkan UUID",
      tags: ["Orders"],
      parameters: [
        {
          name: "id",
          in: "path",
          required: true,
          description: "UUID order",
          schema: { type: "string", format: "uuid" },
        },
      ],
      responses: {
        200: { description: "Order details" },
        404: { description: "Order not found" },
      },
    },
  })
  .get("/health", () => ({ status: "ok", service: "order-service" }), {
    detail: {
      summary: "Health check",
      description: "Endpoint untuk memeriksa kesehatan service",
      tags: ["Health"],
      responses: {
        200: {
          description: "Service healthy",
          content: {
            "application/json": {
              example: { status: "ok", service: "order-service" },
            },
          },
        },
      },
    },
  })
  .listen(3002);

console.log(`Order Service running on port ${app.server?.port}`);
console.log(`Swagger UI: http://localhost:${app.server?.port}/swagger`);
