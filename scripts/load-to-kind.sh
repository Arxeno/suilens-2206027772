#!/bin/bash
set -e

CLUSTER_NAME="${1:-suilens-cluster}"

echo "📥 Loading images to kind cluster: $CLUSTER_NAME..."

kind load docker-image catalog-service:latest --name "$CLUSTER_NAME"
echo "✅ catalog-service loaded"

kind load docker-image order-service:latest --name "$CLUSTER_NAME"
echo "✅ order-service loaded"

kind load docker-image notification-service:latest --name "$CLUSTER_NAME"
echo "✅ notification-service loaded"

kind load docker-image suilens-frontend:latest --name "$CLUSTER_NAME"
echo "✅ suilens-frontend loaded"

echo ""
echo "✅ All images loaded to kind cluster!"
