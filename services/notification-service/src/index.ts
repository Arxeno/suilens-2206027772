import { Elysia } from "elysia";
import { swagger } from "@elysiajs/swagger";
import { WebSocketServer } from "ws";
import amqplib from "amqplib";
import { db } from "./db";
import { notifications } from "./db/schema";

const RABBITMQ_URL =
  process.env.RABBITMQ_URL || "amqp://guest:guest@localhost:5672";
const EXCHANGE_NAME = "suilens.events";
const QUEUE_NAME = "notification-service.order-events";
const WS_PORT = 3003;

// Store connected WebSocket clients
const clients = new Set<any>();

async function startConsumer() {
  let retries = 0;
  const maxRetries = 10;
  const retryDelay = 2000;

  while (retries < maxRetries) {
    try {
      const connection = await amqplib.connect(RABBITMQ_URL);
      const channel = await connection.createChannel();

      await channel.assertExchange(EXCHANGE_NAME, "topic", { durable: true });
      await channel.assertQueue(QUEUE_NAME, { durable: true });
      await channel.bindQueue(QUEUE_NAME, EXCHANGE_NAME, "order.*");

      console.log(`Notification Service listening on queue: ${QUEUE_NAME}`);

      channel.consume(QUEUE_NAME, async (msg) => {
        if (!msg) return;

        try {
          const event = JSON.parse(msg.content.toString());
          console.log(`Received event: ${event.event}`, event.data);

          if (event.event === "order.placed") {
            const { orderId, customerName, customerEmail, lensName } =
              event.data;

            await db.insert(notifications).values({
              orderId,
              type: "order_placed",
              recipient: customerEmail,
              message: `Hi ${customerName}, your rental order for ${lensName} has been placed successfully. Order ID: ${orderId}`,
            });

            // Broadcast to all connected WebSocket clients
            const notification = {
              event: "order.placed",
              timestamp: new Date().toISOString(),
              data: {
                orderId,
                customerName,
                lensName,
              },
            };

            clients.forEach((client) => {
              try {
                if (client.readyState === 1) { // WebSocket.OPEN
                  client.send(JSON.stringify(notification));
                }
              } catch (err) {
                console.error("Error sending to client:", err);
              }
            });

            console.log(`Notification broadcasted for order ${orderId}`);
          }

          channel.ack(msg);
        } catch (error) {
          console.error("Error processing message:", error);
          channel.nack(msg, false, true);
        }
      });

      return;
    } catch (error) {
      retries++;
      console.warn(
        `Failed to connect to RabbitMQ (attempt ${retries}/${maxRetries}):`,
        (error as Error).message,
      );
      if (retries < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, retryDelay));
      }
    }
  }

  console.error(
    "Failed to connect to RabbitMQ after maximum retries. Continuing without consumer.",
  );
}

// Create Elysia app for HTTP endpoints
const app = new Elysia()
  .use(swagger({
    documentation: {
      info: {
        title: "Notification Service API",
        version: "1.0.0",
        description: "API untuk mengelola notifikasi pemesanan dengan WebSocket real-time",
      },
      tags: [
        { name: "WebSocket", description: "Real-time WebSocket endpoints" },
        { name: "Health", description: "Health check endpoints" },
      ],
    },
  }))
  .get("/health", () => ({ status: "ok", service: "notification-service" }), {
    detail: {
      summary: "Health check",
      description: "Endpoint untuk memeriksa kesehatan service",
      tags: ["Health"],
      responses: {
        200: {
          description: "Service healthy",
          content: {
            "application/json": {
              example: { status: "ok", service: "notification-service" },
            },
          },
        },
      },
    },
  })
  .listen(WS_PORT);

// Create separate WebSocket server
const wss = new WebSocketServer({ port: 8080 });

wss.on("connection", (ws) => {
  console.log("WebSocket client connected");
  clients.add(ws);
  
  ws.send(JSON.stringify({ 
    type: "connected", 
    message: "Connected to notification service",
    timestamp: new Date().toISOString(),
  }));

  ws.on("message", (message) => {
    console.log("Received message from client:", message.toString());
    ws.send(JSON.stringify({ 
      type: "ack", 
      received: message.toString(),
      timestamp: new Date().toISOString(),
    }));
  });

  ws.on("close", () => {
    console.log("WebSocket client disconnected");
    clients.delete(ws);
  });

  ws.on("error", (error) => {
    console.error("WebSocket error:", error);
    clients.delete(ws);
  });
});

// Start RabbitMQ consumer
startConsumer().catch(console.error);

console.log(`Notification Service HTTP running on port ${WS_PORT}`);
console.log(`WebSocket Server running on port 8080`);
console.log(`Swagger UI: http://localhost:${WS_PORT}/swagger`);
