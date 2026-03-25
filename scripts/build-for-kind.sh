#!/bin/bash
set -e

echo "🐳 Building Docker images for Kubernetes..."

# Build catalog-service
echo "📦 Building catalog-service..."
cd services/catalog-service
docker build -t catalog-service:latest .
cd ../..

# Build order-service
echo "📦 Building order-service..."
cd services/order-service
docker build -t order-service:latest .
cd ../..

# Build notification-service
echo "📦 Building notification-service..."
cd services/notification-service
docker build -t notification-service:latest .
cd ../..

# Build frontend
echo "📦 Building frontend..."
cd frontend/suilens-frontend
docker build -t suilens-frontend:latest .
cd ../..

echo "✅ All images built successfully!"
echo ""
echo "📋 Next steps:"
echo "   1. Ensure kind cluster is running: kind create cluster --name suilens-cluster"
echo "   2. Load images to kind: ./scripts/load-to-kind.sh"
echo "   3. Deploy to Kubernetes: kubectl apply -f k8s/"
