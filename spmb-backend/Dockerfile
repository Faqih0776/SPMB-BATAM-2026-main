# syntax=docker/dockerfile:1.7

# Stage 1: Build
FROM golang:1.25-alpine AS builder

# Install build dependencies
RUN apk add --no-cache git ca-certificates tzdata build-base

# Set working directory
WORKDIR /build

# Copy go mod files
COPY go.mod go.sum ./

# Copy source code
COPY . .

# Build the application in a single layer so module/build caches and
# compiler temp output stay in cache mounts instead of filling the image FS.
# Enable CGO for mattn/go-sqlite3 (required by WhatsApp WhatsMeow)
RUN --mount=type=cache,target=/tmp/go-build-cache \
    --mount=type=cache,target=/tmp/go-mod-cache \
    --mount=type=cache,target=/tmp/go-tmp-work \
    GOCACHE=/tmp/go-build-cache \
    GOMODCACHE=/tmp/go-mod-cache \
    GOTMPDIR=/tmp/go-tmp-work \
    CGO_ENABLED=1 GOOS=linux GOARCH=amd64 go build \
    -ldflags='-w -s' \
    -o server ./cmd/server

RUN chmod +x server

# Stage 2: Runtime
FROM alpine:latest

# Install runtime dependencies
RUN apk --no-cache add ca-certificates curl tzdata

# Create non-root user
RUN addgroup -g 1000 spmb && \
    adduser -D -u 1000 -G spmb spmb

# Set working directory
WORKDIR /app

# Copy binary from builder
COPY --from=builder /build/server .

# Copy configuration and migration files
COPY --from=builder /build/sql ./sql
COPY --from=builder /build/migrations ./migrations

# Create directories with correct permissions
RUN mkdir -p logs uploads temp && \
    chown -R spmb:spmb /app

# Switch to non-root user
USER spmb

# Expose port
EXPOSE 8080

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD curl -f http://localhost:8080/health || exit 1

# Run the application
CMD ["./server"]
