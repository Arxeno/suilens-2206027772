# Suilens Microservices - A03 Deployment

Microservices tutorial implementation for Assignment A03: API Documentation, WebSocket, and Kubernetes Deployment.

## 📋 Features Implemented

- ✅ **OpenAPI/Swagger Documentation** - All services have interactive API docs
- ✅ **WebSocket Real-time Notifications** - Live order notifications on frontend
- ✅ **Kubernetes Deployment** - Deployed to kind cluster with 1 control plane + 2 workers

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- [Bun](https://bun.sh/) runtime
- [Docker](https://docker.com/) & Docker Compose
- [Node.js](https://nodejs.org/) (for frontend)
- [kubectl](https://kubernetes.io/docs/tasks/tools/) & [kind](https://kind.sigs.k8s.io/) (for K8s deployment)

### 1. Start Infrastructure

```bash
docker compose up -d catalog-db order-db notification-db rabbitmq
```

### 2. Setup Databases

```bash
# Catalog Service
cd services/catalog-service
bun install
bunx drizzle-kit push
bun run src/db/seed.ts

# Order Service
cd ../order-service
bun install
bunx drizzle-kit push

# Notification Service
cd ../notification-service
bun install
bunx drizzle-kit push
```

### 3. Start Services

Terminal 1 - Catalog Service:
```bash
cd services/catalog-service
bun run src/index.ts
```

Terminal 2 - Order Service:
```bash
cd services/order-service
bun run src/index.ts
```

Terminal 3 - Notification Service:
```bash
cd services/notification-service
bun run src/index.ts
```

Terminal 4 - Frontend:
```bash
cd frontend/suilens-frontend
pnpm install
pnpm dev
```

### 4. Access Services

| Service | URL |
|---------|-----|
| Catalog API Docs | http://localhost:3001/swagger |
| Order API Docs | http://localhost:3002/swagger |
| Notification API Docs | http://localhost:3003/swagger |
| Frontend | http://localhost:5173 |

---

## 🔌 WebSocket Testing

### Smoke Test (with your data)

```bash
# Get a lens ID
LENS_ID=$(curl -s http://localhost:3001/api/lenses | jq -r '.[0].id')

# Create order (replace with your name and NPM)
curl -X POST http://localhost:3002/api/orders \
  -H "Content-Type: application/json" \
  -d '{
    "customerName": "<NAMA_KAMU>",
    "customerEmail": "2206027772@gmail.com",
    "lensId": "'"$LENS_ID"'",
    "startDate": "2025-03-01",
    "endDate": "2025-03-05"
  }' | jq
```

**Expected Result**: Open http://localhost:5173 and see real-time notification appear!

---

## ☸️ Kubernetes Deployment

### 1. Create Kind Cluster

```bash
kind create cluster --config kind-config.yaml
```

Verify cluster:
```bash
kubectl get nodes
```

Expected output:
```
NAME                         STATUS   ROLES           AGE
suilens-cluster-control-plane   Ready    control-plane   1m
suilens-cluster-worker          Ready    <none>          1m
suilens-cluster-worker2         Ready    <none>          1m
```

### 2. Build & Load Images

```bash
# Build all images
./scripts/build-for-kind.sh

# Load to kind
./scripts/load-to-kind.sh
```

### 3. Deploy to Kubernetes

```bash
# Replace <NPM> with your actual NPM
NPM=2206027772

# Update namespace and deploy
sed -i "s/suilens-2206027772/suilens-$NPM/g" k8s/*.yaml
kubectl apply -f k8s/
```

Or use the deploy script:
```bash
./scripts/deploy.sh suilens-$NPM
```

### 4. Verify Deployment

```bash
kubectl get pods -o wide -n suilens-$NPM
```

### 5. Access Services (Kubernetes)

| Service | URL |
|---------|-----|
| Catalog API | http://localhost:30001/swagger |
| Order API | http://localhost:30002/swagger |
| Notification API | http://localhost:30003/swagger |
| Frontend | http://localhost:30517 |

---

## 📸 Screenshots

### OpenAPI Documentation

#### Catalog Service
![Catalog Service Swagger](screenshots/catalog-swagger.png)

#### Order Service
![Order Service Swagger](screenshots/order-swagger.png)

#### Notification Service
![Notification Service Swagger](screenshots/notification-swagger.png)

### WebSocket Real-time Notifications

**Before POST:**
![WebSocket Before](screenshots/websocket-before.png)

**After POST:**
![WebSocket After](screenshots/websocket-after.png)

### Kubernetes Deployment

```bash
kubectl get nodes
```
![Kubectl Get Nodes](screenshots/kubectl-nodes.png)

```bash
kubectl get pods -o wide -n suilens-2206027772
```
![Kubectl Get Pods](screenshots/kubectl-pods.png)

---

## 📁 Project Structure

```
.
├── docker-compose.yml          # Local development infrastructure
├── kind-config.yaml            # Kind cluster configuration
├── README.md                   # This file
├── k8s/                        # Kubernetes manifests
│   ├── 00-namespace.yaml
│   ├── 01-configmap.yaml
│   ├── 02-rabbitmq.yaml
│   ├── 03-postgres-catalog.yaml
│   ├── 04-postgres-order.yaml
│   ├── 05-postgres-notification.yaml
│   ├── 06-catalog-service.yaml
│   ├── 07-order-service.yaml
│   ├── 08-notification-service.yaml
│   └── 09-frontend.yaml
├── scripts/                    # Helper scripts
│   ├── build-for-kind.sh
│   ├── load-to-kind.sh
│   └── deploy.sh
├── services/
│   ├── catalog-service/        # Lens catalog API (port 3001)
│   ├── order-service/          # Order management API (port 3002)
│   └── notification-service/   # WebSocket + Notification consumer (port 3003)
└── frontend/
    └── suilens-frontend/       # Vue.js frontend (port 5173)
```

---

## 🔧 Technologies Used

- **Backend**: Elysia.js (Bun runtime)
- **Database**: PostgreSQL 16 + Drizzle ORM
- **Message Queue**: RabbitMQ
- **Frontend**: Vue 3 + Vuetify 3 + TanStack Query
- **Documentation**: OpenAPI 3.0 + Swagger UI
- **Real-time**: WebSocket (@elysiajs/websocket)
- **Container**: Docker
- **Orchestration**: Kubernetes (kind)

---

## 📝 API Endpoints

### Catalog Service (Port 3001)
- `GET /api/lenses` - List all lenses
- `GET /api/lenses/:id` - Get lens by ID
- `GET /health` - Health check
- `GET /swagger` - API Documentation

### Order Service (Port 3002)
- `POST /api/orders` - Create new order
- `GET /api/orders` - List all orders
- `GET /api/orders/:id` - Get order by ID
- `GET /health` - Health check
- `GET /swagger` - API Documentation

### Notification Service (Port 3003)
- `WS /ws/notifications` - WebSocket for real-time notifications
- `GET /health` - Health check
- `GET /swagger` - API Documentation

---

## 🎓 Assignment Requirements Checklist

- [x] OpenAPI documentation implemented for all endpoints
- [x] WebSocket API implemented for real-time notifications
- [x] Frontend shows live notifications via WebSocket
- [x] Local Kubernetes cluster created (1 control plane + 2 workers)
- [x] Application deployed to namespace `suilens-2206027772`
- [x] Screenshots included in README

---

## 🐛 Troubleshooting

### WebSocket not connecting
- Check notification-service is running: `curl http://localhost:3003/health`
- Check browser console for connection errors
- Ensure `VITE_WS_URL` environment variable is correct

### Kubernetes pods not starting
- Check image is loaded: `docker images | grep suilens`
- Check logs: `kubectl logs -n suilens-2206027772 <pod-name>`
- Check events: `kubectl get events -n suilens-2206027772`

### Database connection errors
- Ensure PostgreSQL pods are ready: `kubectl get pods -n suilens-2206027772`
- Check init containers completed successfully

---

**Author**: Raisyam Muhammad Fauzan Burhani  
**NPM**: 2206027772  
**Course**: Advanced Application Workshop (AAW)
