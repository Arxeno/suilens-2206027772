#!/bin/bash
set -e

NAMESPACE="${1:-suilens-2206027772}"

echo "🚀 Deploying to namespace: $NAMESPACE"
echo ""

# Update namespace in all files
echo "📝 Updating namespace in manifests..."
sed -i "s/suilens-2206027772/$NAMESPACE/g" k8s/*.yaml

# Create namespace
echo "📁 Creating namespace..."
kubectl create namespace "$NAMESPACE" --dry-run=client -o yaml | kubectl apply -f -

# Deploy infrastructure (databases & rabbitmq)
echo "🗄️  Deploying databases..."
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-rabbitmq.yaml
kubectl apply -f k8s/03-postgres-catalog.yaml
kubectl apply -f k8s/04-postgres-order.yaml
kubectl apply -f k8s/05-postgres-notification.yaml

echo "⏳ Waiting for databases to be ready..."
kubectl wait --for=condition=ready pod -l app=catalog-db -n "$NAMESPACE" --timeout=120s
kubectl wait --for=condition=ready pod -l app=order-db -n "$NAMESPACE" --timeout=120s
kubectl wait --for=condition=ready pod -l app=notification-db -n "$NAMESPACE" --timeout=120s
kubectl wait --for=condition=ready pod -l app=rabbitmq -n "$NAMESPACE" --timeout=120s

echo "📡 Deploying services..."
kubectl apply -f k8s/06-catalog-service.yaml
kubectl apply -f k8s/07-order-service.yaml
kubectl apply -f k8s/08-notification-service.yaml
kubectl apply -f k8s/09-frontend.yaml

echo ""
echo "✅ Deployment complete!"
echo ""
echo "📊 Check status with:"
echo "   kubectl get pods -n $NAMESPACE"
echo ""
echo "🔗 Access services at:"
echo "   Catalog API:    http://localhost:30001/swagger"
echo "   Order API:      http://localhost:30002/swagger"
echo "   Notification:   http://localhost:30003/swagger"
echo "   Frontend:       http://localhost:30517"
