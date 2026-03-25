<template>
  <v-app>
    <v-main>
      <v-container class="py-8" max-width="800">
        <!-- WebSocket Connection Status -->
        <v-alert
          :type="connectionStatus === 'Connected' ? 'success' : 'warning'"
          variant="tonal"
          class="mb-4"
          density="compact"
        >
          WebSocket Status: {{ connectionStatus }}
          <template v-if="connectionStatus === 'Error'">
            <v-btn size="small" variant="text" @click="reconnect" class="ml-2">
              Reconnect
            </v-btn>
          </template>
        </v-alert>

        <!-- Notifications Card -->
        <v-card>
          <v-card-title class="d-flex align-center">
            <v-icon icon="mdi-bell" class="mr-2"></v-icon>
            Live Order Notifications
            <v-spacer></v-spacer>
            <v-chip
              v-if="notifications.length > 0"
              color="primary"
              size="small"
            >
              {{ notifications.length }}
            </v-chip>
          </v-card-title>
          <v-divider></v-divider>

          <v-card-text class="py-6" style="min-height: 500px">
            <!-- Empty State -->
            <div
              v-if="notifications.length === 0"
              class="text-center text-grey py-8"
            >
              <v-icon icon="mdi-bell-off" size="48" class="mb-2"></v-icon>
              <p class="text-body-1">No notifications yet</p>
              <p class="text-caption text-grey-darken-1">
                Waiting for new orders...
              </p>
            </div>

            <!-- Notifications List -->
            <div v-else>
              <v-slide-y-transition group>
                <div
                  v-for="(notification, index) in notifications"
                  :key="notification.timestamp + index"
                  class="mb-4 pa-4 rounded-lg"
                  :class="index === 0 ? 'bg-primary-lighten-5' : 'bg-grey-lighten-4'"
                  :style="index < notifications.length - 1 ? 'border-bottom: 1px solid #e0e0e0;' : ''"
                >
                  <div class="d-flex align-start">
                    <v-icon
                      icon="mdi-camera"
                      color="primary"
                      class="mr-3 mt-1"
                    ></v-icon>
                    <div class="flex-grow-1">
                      <p class="text-body-2 font-weight-medium mb-1">
                        Order placed for <strong>{{ notification.data.lensName }}</strong>
                      </p>
                      <p class="text-caption text-grey-darken-1 mb-1">
                        by <strong>{{ notification.data.customerName }}</strong>
                      </p>
                      <p class="text-caption text-grey">
                        Order ID: {{ notification.data.orderId.substring(0, 8) }}...
                      </p>
                    </div>
                    <v-chip
                      size="x-small"
                      color="success"
                      variant="outlined"
                    >
                      {{ formatTime(notification.timestamp) }}
                    </v-chip>
                  </div>
                </div>
              </v-slide-y-transition>
            </div>
          </v-card-text>

          <v-divider v-if="notifications.length > 0"></v-divider>
          <v-card-actions v-if="notifications.length > 0">
            <v-spacer></v-spacer>
            <v-btn
              size="small"
              variant="text"
              color="error"
              prepend-icon="mdi-delete"
              @click="clearNotifications"
            >
              Clear All
            </v-btn>
          </v-card-actions>
        </v-card>

        <!-- Test Instructions Card -->
        <v-card class="mt-6" variant="outlined">
          <v-card-title class="text-subtitle-1">
            <v-icon icon="mdi-information" class="mr-2"></v-icon>
            How to Test
          </v-card-title>
          <v-card-text>
            <ol class="text-body-2 pl-4">
              <li class="mb-2">Ensure all services are running (Catalog, Order, Notification)</li>
              <li class="mb-2">RabbitMQ must be running for message queue</li>
              <li class="mb-2">Run the smoke test command from README.md</li>
              <li>New order notifications will appear here in real-time!</li>
            </ol>
          </v-card-text>
        </v-card>
      </v-container>
    </v-main>

    <v-footer app class="d-flex justify-center py-4">
      <span class="text-caption text-grey">
        Suilens Microservices Demo — WebSocket Real-time Notifications
      </span>
    </v-footer>
  </v-app>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from "vue";

const notifications = ref([]);
const connectionStatus = ref("Disconnected");
let ws = null;
let reconnectInterval = null;

function formatTime(timestamp) {
  const date = new Date(timestamp);
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function clearNotifications() {
  notifications.value = [];
}

function connectWebSocket() {
  // Gunakan environment variable atau default ke localhost
  const wsUrl = import.meta.env.VITE_WS_URL || "ws://localhost:3003/ws/notifications";
  
  console.log("Connecting to WebSocket:", wsUrl);
  connectionStatus.value = "Connecting...";
  
  try {
    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      console.log("✅ WebSocket connected");
      connectionStatus.value = "Connected";
      // Clear any reconnect interval
      if (reconnectInterval) {
        clearInterval(reconnectInterval);
        reconnectInterval = null;
      }
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log("📨 WebSocket message received:", data);

        if (data.event === "order.placed") {
          // Add to beginning of array (newest first)
          notifications.value.unshift(data);
          // Keep only last 50 notifications
          if (notifications.value.length > 50) {
            notifications.value = notifications.value.slice(0, 50);
          }
        }
      } catch (err) {
        console.error("Error parsing WebSocket message:", err);
      }
    };

    ws.onclose = (event) => {
      console.log("❌ WebSocket disconnected:", event.code, event.reason);
      connectionStatus.value = "Disconnected";
      ws = null;
      // Auto reconnect after 3 seconds
      if (!reconnectInterval) {
        reconnectInterval = setTimeout(() => {
          console.log("🔄 Attempting to reconnect...");
          connectWebSocket();
        }, 3000);
      }
    };

    ws.onerror = (error) => {
      console.error("❌ WebSocket error:", error);
      connectionStatus.value = "Error";
    };
  } catch (err) {
    console.error("Failed to create WebSocket connection:", err);
    connectionStatus.value = "Error";
  }
}

function reconnect() {
  if (ws) {
    ws.close();
  }
  connectWebSocket();
}

onMounted(() => {
  connectWebSocket();
});

onUnmounted(() => {
  if (reconnectInterval) {
    clearTimeout(reconnectInterval);
  }
  if (ws) {
    ws.close();
  }
});
</script>

<style scoped>
.bg-primary-lighten-5 {
  background-color: rgba(var(--v-theme-primary), 0.05);
}
</style>
