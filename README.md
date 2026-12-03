# Event-Driven E-Commerce Order & Inventory Platform

[![CI Build](https://github.com/sivaitsme-arch/event-driven-ecommerce-platform/actions/workflows/ci.yml/badge.svg)](https://github.com/sivaitsme-arch/event-driven-ecommerce-platform/actions/workflows/ci.yml)
[![Java](https://img.shields.io/badge/Java-17-orange?logo=openjdk&logoColor=white)](https://adoptium.net/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.3.5-6DB33F?logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![Spring Cloud](https://img.shields.io/badge/Spring%20Cloud-2023.0.3-6DB33F?logo=spring&logoColor=white)](https://spring.io/projects/spring-cloud)
[![Angular](https://img.shields.io/badge/Angular-18-DD0031?logo=angular&logoColor=white)](https://angular.dev/)
[![Apache Kafka](https://img.shields.io/badge/Apache%20Kafka-3.7.0-231F20?logo=apachekafka&logoColor=white)](https://kafka.apache.org/)
[![Redis](https://img.shields.io/badge/Redis-7.2-DC382D?logo=redis&logoColor=white)](https://redis.io/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?logo=mysql&logoColor=white)](https://www.mysql.com/)
[![Resilience4j](https://img.shields.io/badge/Resilience4j-Circuit%20Breaker-blue)](https://resilience4j.readme.io/)
[![Zipkin](https://img.shields.io/badge/Zipkin-Distributed%20Tracing-FF6F00?logo=zipkin&logoColor=white)](https://zipkin.io/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)

A production-oriented, **event-driven microservices platform** built with **Java 17**, **Spring Boot 3.3.5**, **Spring Cloud**, **Angular 18**, **Apache Kafka**, **Redis**, **MySQL 8.0**, **Resilience4j**, and **Micrometer + Zipkin**. It models a complete e-commerce checkout and fulfillment workflow featuring **Zero-Trust Edge Security** with single-use refresh token rotation, **Cache-Aside catalog reads**, **Optimistic Locking** to eliminate flash-sale overselling, a **Choreography-Based Order Saga**, **Delivery Fulfillment Lifecycle Tracking**, **Admin Operations Views**, **Order-Scoped Customer ↔ Admin Support Chat**, and **HTML Email Notifications** via Kafka and MailHog.

---

## Table of Contents

- [Repository Structure](#repository-structure)
- [System Architecture](#system-architecture)
- [Microservices & Infrastructure Directory](#microservices--infrastructure-directory)
- [Key Architectural Flows](#key-architectural-flows)
- [Quick Start Guide](#quick-start-guide)
- [Kubernetes Deployment (minikube / kind)](#kubernetes-deployment-minikube--kind)
- [End-to-End API Walkthrough](#end-to-end-api-walkthrough)
- [Testing & Concurrency Verification](#testing--concurrency-verification)
- [Future Roadmap](#future-roadmap)

---

## Repository Structure

Multi-module Maven monorepo managed by a shared parent POM (`com.ecommerce:ecommerce-platform`) alongside the Angular 18 storefront (`ecommerce-ui`):

```text
ecommerce-platform/
├── common-lib/          # Shared RFC 7807 ProblemDetail handler, exceptions & Kafka event contracts
├── eureka-server/       # Netflix Eureka Service Registry & Discovery (Port 8761)
├── api-gateway/         # Reactive Spring Cloud Gateway, JWT filter, CORS & Resilience4j (Port 8090)
├── auth-service/        # Registration, login, JWT issuance & refresh token rotation (Port 8081)
├── product-service/     # Product catalog CRUD + Redis Cache-Aside layer (Port 8082)
├── order-service/       # Order Saga, delivery lifecycle tracking & order-scoped support chat (Port 8083)
├── inventory-service/   # Stock reservation (@Version optimistic locking) & admin stock overview (Port 8084)
├── notification-service/# Event-driven HTML email alerts (order, delivery & support replies) via MailHog (Port 8085)
├── ecommerce-ui/        # Angular 18 storefront: Nginx SPA container, delivery tracker & chat (Port 4200)
├── k8s/                 # Kubernetes manifests (00-base, 01-infra, 02-platform, 03-apps + HPAs)
├── docker/mysql/        # Database initialization script (auth_db, product_db, order_db, inventory_db)
├── docker-compose.yml   # Single-command full-stack container orchestration
└── pom.xml              # Root Maven parent & module declarations
```

---

## System Architecture

```text
                              +-----------------------------------+
                              | Angular 18 UI (:4200) / cURL      |
                              +-----------------+-----------------+
                                                | HTTP :8090
                                                v
+--------------------+        +-----------------------------------+
|  eureka-server     |<------>|           api-gateway             |
|  Registry (:8761)  |  lb:// |  AuthenticationFilter (JWT)       |
+--------------------+        |  Resilience4j Circuit Breakers    |
                              +--+-------+-------------+-------+--+
                                 |       |             |       |
            /api/v1/auth/**      |       |             |       |  /api/v1/inventory/**
            /api/v1/users/**     |       |             |       |
                                 v       |             |       v
                    +------------+--+    |             |  +----+----------------+
                    | auth-service  |    |             |  |  inventory-service  |
                    |    (:8081)    |    |             |  |       (:8084)       |
                    +-------+-------+    |             |  +----+----------+-----+
                            |            |             |       ^          |
                            v            |             |       |          v
                       [auth_db]         |             |       |    [inventory_db]
                       MySQL 8.0         |             |       |      MySQL 8.0
                                         |             |       |
               /api/v1/products/**       |             |       | /api/v1/orders/**
                                         v             v       |
                              +----------+----+   +----+-------+----+
                              |product-service|   |  order-service  |
                              |    (:8082)    |   |     (:8083)     |
                              +----+-----+----+   +----+-------+----+
                                   |     |             |       ^
                     Cache-Aside   |     v             |       |
                       (:6379)     | [product_db]      |       |
                                   v   MySQL 8.0       v       |
                              +---------+          +---+-------+-----+
                              |  Redis  |          |  Apache Kafka   |
                              +---------+          |     (:9092)     |
                                                   | - order-events  |
                                                   | - inventory-    |
                                                   |   events        |
                                                   | - delivery-     |
                                                   |   events        |
                                                   | - support-      |
                                                   |   events        |
                                                   +--------+--------+
                                                            | (groupId: notification-service-group)
                                                            v
                                                   +--------+------------+     SMTP :1025     +--------------------+
                                                   |notification-service |------------------->|      MailHog       |
                                                   |       (:8085)       |                    |  (:8025 Web UI)    |
                                                   +---------------------+                    +--------------------+

   All Services ----(Micrometer Brave Spans / traceId propagation)----> Zipkin (:9411)
```

```mermaid
flowchart LR
    Client([Angular 18 UI :4200 / Client]) -->|:8090| GW[API Gateway<br/>JWT Filter + CircuitBreaker]
    GW <-->|Service Discovery| Eureka[Eureka Server :8761]

    GW -->|/api/v1/auth/**| Auth[auth-service :8081]
    GW -->|/api/v1/products/**| Prod[product-service :8082]
    GW -->|/api/v1/orders/**| Ord[order-service :8083]
    GW -->|/api/v1/inventory/**| Inv[inventory-service :8084]

    Auth --> AuthDB[(MySQL: auth_db)]
    Prod --> ProdDB[(MySQL: product_db)]
    Prod <-->|Cache-Aside| Redis[(Redis :6379)]
    Ord --> OrdDB[(MySQL: order_db)]
    Inv --> InvDB[(MySQL: inventory_db)]

    Ord -->|order-events, delivery-events, support-events| Kafka{{Apache Kafka :9092}}
    Kafka -->|order-events| Inv
    Inv -->|inventory-events| Kafka
    Kafka -->|inventory-events| Ord
    Kafka -->|inventory-events, delivery-events, support-events| Notif[notification-service :8085]
    Notif -->|HTML Email SMTP :1025| MailHog([MailHog :8025 Web UI])

    GW -.->|Spans| Zipkin([Zipkin :9411])
    Auth -.-> Zipkin
    Prod -.-> Zipkin
    Ord -.-> Zipkin
    Inv -.-> Zipkin
    Notif -.-> Zipkin
```

---

## Microservices & Infrastructure Directory

| Component | Port | Database / Store | Core Responsibility |
| :--- | :--- | :--- | :--- |
| **`common-lib`** | — | — | Shared JAR with RFC 7807 `ProblemDetail` (`GlobalExceptionHandler`), domain exceptions (`ForbiddenException`, `ResourceNotFoundException`), and event records (`OrderCreatedEvent`, `InventoryResultEvent`, `OrderDeliveryUpdatedEvent`, `OrderSupportMessageEvent`) |
| **`eureka-server`** | `8761` | In-Memory | Service registry and dynamic instance discovery for `lb://` gateway routing |
| **`api-gateway`** | `8090` | Stateless (JWT) | Reactive edge proxy, stateless JWT validation, header spoofing protection, CORS (`GET, POST, PUT, PATCH, DELETE, OPTIONS`), and Resilience4j circuit breakers |
| **`auth-service`** | `8081` | MySQL (`auth_db`) | BCrypt registration, RBAC (`ROLE_CUSTOMER`, `ROLE_ADMIN`), JWT issuance, and single-use refresh token rotation |
| **`product-service`** | `8082` | MySQL (`product_db`) + Redis | Product catalog CRUD with Redis Cache-Aside (`@Cacheable` / `@CacheEvict`, 10-minute TTL) |
| **`order-service`** | `8083` | MySQL (`order_db`) + Kafka | Order creation (`202 Accepted`), Saga initiation (`order-events`), delivery lifecycle tracking (`delivery-events`), admin master orders, and order-scoped support chat (`order_messages`, `support-events`) |
| **`inventory-service`** | `8084` | MySQL (`inventory_db`) + Kafka | Stock management, admin inventory overview (`GET /api/v1/inventory`), direct stock adjustment (`PUT /api/v1/inventory/{sku}`), flash-sale `@Version` optimistic locking, and Kafka reservation consumer |
| **`notification-service`** | `8085` | Kafka + SMTP (MailHog) | Independent Kafka consumer (`notification-service-group`) sending HTML emails for order confirmation/cancellation, delivery milestones, and admin support replies via `JavaMailSender` |
| **`ecommerce-ui`** | `4200` | Browser (`localStorage` JWT) | Angular 18 storefront with product catalog, customer 4-step delivery tracker, admin operations views (`/admin/orders`, `/admin/inventory`), and live polling order support chat drawer |
| **`mysql`** | `3307` (host) / `3306` | Persistent Volume (`mysql_data`) | MySQL 8.0 hosting isolated per-service schemas initialized via `docker/mysql/init.sql` & Flyway |
| **`redis`** | `6379` | In-Memory | Distributed cache for `product-service` (`products::<id>`) |
| **`kafka`** | `9092` | KRaft Broker | Event backbone carrying `order-events`, `inventory-events`, `delivery-events`, and `support-events` |
| **`mailhog`** | `1025` (SMTP) / `8025` (Web UI) | In-Memory | Local SMTP capture server and web inbox UI (`http://localhost:8025`) for inspecting rendered HTML order, delivery, and support reply emails |
| **`zipkin`** | `9411` | In-Memory | Distributed trace collector visualizing end-to-end HTTP and Kafka spans |

---

## Key Architectural Flows

### 1. Security & Zero-Trust Edge Routing
1. **Stateless Edge Validation (`AuthenticationFilter`)**: All protected routes (`/api/v1/users/**`, `/api/v1/products/**`, `/api/v1/orders/**`, `/api/v1/inventory/**`) pass through `AuthenticationFilter` in `api-gateway`. The filter extracts `Authorization: Bearer <token>` and verifies the HMAC-SHA signature locally using `JwtUtil`—zero database calls on the hot path.
2. **Header Spoofing Prevention**: Before forwarding a verified request downstream, `AuthenticationFilter` strips any client-supplied `X-User-Id`, `X-User-Roles`, and `X-User-Email` headers and injects trusted values extracted from the verified JWT claims (`userId`, `role`, and `sub` email).
3. **Downstream RBAC & Ownership Enforcement**:
    - Admin-only endpoints (`POST/PUT/DELETE /api/v1/products/**`, `GET /api/v1/inventory`, `POST /api/v1/inventory/stock`, `PUT /api/v1/inventory/{sku}`, `GET /api/v1/orders/admin/all`, `PATCH /api/v1/orders/{id}/delivery`) enforce `ROLE_ADMIN` via `X-User-Roles` (`403 Forbidden` otherwise).
    - Order-scoped support chat endpoints (`GET/POST /api/v1/orders/{orderId}/messages`) enforce that the requester either holds `ROLE_ADMIN` or owns the target order (`order.userId == requesterId`), returning `403 Forbidden` (`ProblemDetail`) for unauthorized users.
4. **Single-Use Refresh Token Rotation (`auth-service`)**:
    - `POST /api/v1/auth/refresh` invokes `RefreshTokenService.rotateRefreshToken(...)`, marking the presented refresh token as `revoked = true` and issuing a fresh access + refresh token pair.
    - **Replay-Attack Detection**: Re-submitting a revoked refresh token immediately triggers `revokeAllUserTokens(user)` to invalidate all active sessions for that user.

### 2. Redis Cache-Aside Catalog Reads
- `product-service` configures Redis via `RedisConfig` (`@EnableCaching`) with a 10-minute TTL (`Duration.ofMinutes(10)`), null-value caching disabled, and JSON serialization (`GenericJackson2JsonRedisSerializer`).
- **Cache Hit / Miss (`@Cacheable(value = "products", key = "#id")`)**: `GET /api/v1/products/{id}` checks Redis key `products::<id>` first before querying `product_db`.
- **Automatic Invalidation (`@CacheEvict(value = "products", key = "#id")`)**: `PUT /api/v1/products/{id}` and `DELETE /api/v1/products/{id}` evict the cached entry atomically.

### 3. Zero-Overselling Concurrency Control
- The `Inventory` JPA entity includes `@Version private Long version;`.
- Inside `InventoryService.reserveStock(StockRequest)` (`@Transactional`), checking `availableQuantity >= quantity`, deducting `availableQuantity`, incrementing `reservedQuantity`, and calling `inventoryRepository.saveAndFlush(inventory)` triggers Hibernate's optimistic lock check (`WHERE id = ? AND version = ?`).
- Concurrent flash-sale checkouts never produce negative stock; competing transactions fail cleanly with `ObjectOptimisticLockingFailureException` and trigger Saga compensation.

### 4. Choreography-Based Order Saga (Happy Path, Compensation & Notifications)
1. **Initiation (`POST /api/v1/orders`)**: `order-service` persists the order with `status = PENDING`, `deliveryStatus = NOT_STARTED`, and `userEmail`, publishes `OrderCreatedEvent` to `order-events` keyed by `orderId`, and returns `202 Accepted`.
2. **Async Stock Reservation (`InventoryEventConsumer`)**: `inventory-service` consumes `OrderCreatedEvent` (`groupId = "inventory-service-group"`) and invokes `inventoryService.reserveStock(...)`.
3. **Outcome Event (`inventory-events`)**:
    - **Happy Path**: Reservation succeeds → publishes `InventoryResultEvent(..., true, null)`.
    - **Failure / Compensation**: Insufficient stock, missing SKU, or optimistic lock conflict → publishes `InventoryResultEvent(..., false, reason)`.
4. **Idempotent Order Reconciliation (`OrderService.handleInventoryResult`)**: `order-service` guards `order.getStatus() == OrderStatus.PENDING`, then transitions to `CONFIRMED` + `deliveryStatus = PROCESSING`, or `CANCELLED` + `deliveryStatus = NOT_STARTED` (persisting `failureReason`).
5. **Parallel Email Notification (`NotificationEventConsumer`)**: `notification-service` consumes `inventory-events` (`groupId = "notification-service-group"`), deduplicates by `orderId`, and sends HTML confirmation or cancellation emails to `userEmail` via MailHog (`:1025` SMTP / `:8025` Web UI).

### 5. Delivery Lifecycle Tracking & Admin Operations (Sprint A)
- **Delivery State Machine**: Confirmed orders start at `PROCESSING` and can be advanced by admins via `PATCH /api/v1/orders/{id}/delivery` across `NOT_STARTED` → `PROCESSING` → `SHIPPED` → `OUT_FOR_DELIVERY` → `DELIVERED` (rejected with `409 Conflict` if the order is `PENDING` or `CANCELLED`).
- **Delivery Milestone Notifications**: Each update publishes `OrderDeliveryUpdatedEvent(orderId, userEmail, sku, quantity, deliveryStatus)` to Kafka topic `delivery-events`. `notification-service` deduplicates by `orderId:deliveryStatus` and emails HTML milestone updates via MailHog.
- **Admin Operations APIs & Angular Views**:
  - **Admin Orders (`/admin/orders`)**: Backed by `GET /api/v1/orders/admin/all?status=...` with status filter pills (`ALL`, `PENDING`, `CONFIRMED`, `CANCELLED`), buyer email/ID visibility, and inline delivery status controls.
  - **Admin Inventory (`/admin/inventory`)**: Backed by `GET /api/v1/inventory` (ordered by `sku` ascending) and `PUT /api/v1/inventory/{sku}` for direct stock-level adjustment, flagging SKUs with `availableQuantity < 5` as `Low Stock`.
  - **Customer Delivery Tracker (`/orders`)**: Renders a 4-step horizontal progress bar (`Processing` → `Shipped` → `Out for Delivery` → `Delivered`) on every `CONFIRMED` order and inside the order details drawer.

### 6. Order-Scoped Customer ↔ Admin Support Chat (Sprint B)
- **Persistence & Ownership Isolation (`order_messages`)**: Flyway migration `V3__create_order_messages_table.sql` stores messages scoped to `order_id` with `sender_id`, `sender_email`, `sender_role`, `message` (max 1,000 chars), and `created_at`. `OrderSupportService` enforces `ROLE_ADMIN` or `order.userId == requesterId` on both `GET` and `POST /api/v1/orders/{orderId}/messages`.
- **Admin Reply Email Alerts (`support-events`)**: Posting a message publishes `OrderSupportMessageEvent(messageId, orderId, customerEmail, senderEmail, senderRole, messagePreview)` to Kafka topic `support-events`. When `senderRole == "ROLE_ADMIN"`, `notification-service` deduplicates by `support:{messageId}` and sends a `"New Support Reply on Order #<id>"` HTML email to the customer via MailHog.
- **Angular Support Chat Drawer (`OrderChatDrawerComponent`)**: Accessible from `"Support Chat"` / `"Chat"` actions on customer orders, order details drawer, and admin orders. Polls `GET /api/v1/orders/{orderId}/messages` every 3 seconds while open and renders distinct Customer vs. Admin (`ADMIN` badge) message bubbles.

### 7. Resilience & Distributed Observability
- **Circuit Breakers & Timeouts (`api-gateway`)**: `product-service` (`productServiceBreaker` → `forward:/fallback/products`) and `order-service` (`orderServiceBreaker` → `forward:/fallback/orders`) routes are wrapped with Resilience4j (`slidingWindowSize: 10`, `minimumNumberOfCalls: 5`, `failureRateThreshold: 50%`, `waitDurationInOpenState: 10s`, `timeoutDuration: 3s`), returning `503 Service Unavailable` JSON payloads when downstream services are unreachable.
- **End-to-End Distributed Tracing**: All six edge and domain services propagate Micrometer Brave trace headers across HTTP and Kafka (`spring.kafka.template.observation-enabled: true` / `listener.observation-enabled: true`) into Zipkin (`:9411`).

---

## Quick Start Guide

### Prerequisites
- **Docker Desktop** (with Docker Compose v2+)
- **Java 17+** & **Maven 3.9+** (for local runs or running tests outside Docker)
- **Node.js 18+ / npm** (for running the Angular 18 `ecommerce-ui` storefront locally)

### Option A: One-Command Full-Stack Startup (Docker Compose)
> **Note:** If you previously ran standalone infrastructure containers (`ecommerce-mysql`, `ecommerce-redis`, `ecommerce-kafka`, `ecommerce-zipkin`), stop them first so ports `3307`, `6379`, `9092`, `9411`, and `8761` do not collide.

```bash
docker compose up --build -d
```

Wait ~30–60 seconds for `mysql` and `eureka-server` healthchecks to turn green and all 13 containers (including the containerized `ecommerce-ui` Nginx SPA) to start, then verify:

- **Angular 18 Storefront:** http://localhost:4200
- **Eureka Dashboard:** http://localhost:8761 *(confirm `API-GATEWAY`, `AUTH-SERVICE`, `PRODUCT-SERVICE`, `ORDER-SERVICE`, `INVENTORY-SERVICE`, and `NOTIFICATION-SERVICE` are `UP`)*
- **API Gateway Base URL:** http://localhost:8090
- **MailHog Web Inbox UI:** http://localhost:8025 *(inspect order, delivery milestone, and support reply HTML emails)*
- **Zipkin Tracing UI:** http://localhost:9411

Check live container status:
```bash
docker compose ps
```

### Option B: Local Development (Infrastructure in Docker, Services via Maven / IDE)
Start only the backing infrastructure services:
```bash
docker compose up -d mysql redis kafka zipkin mailhog
```
> **Kafka Listener Note for Host Runs:** `docker-compose.yml` sets `KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://kafka:9092` for container-to-container networking. When running `order-service`, `inventory-service`, and `notification-service` directly on your Windows/macOS host (`localhost:9092`), add an `EXTERNAL://localhost:9092` listener (or temporarily advertise `PLAINTEXT://localhost:9092`) in `docker-compose.yml` so host producers/consumers can reach the broker.

Then build and boot the services in order (`eureka-server` first):
```bash
mvn clean package -DskipTests
mvn -pl eureka-server spring-boot:run
mvn -pl auth-service spring-boot:run
mvn -pl product-service spring-boot:run
mvn -pl order-service spring-boot:run
mvn -pl inventory-service spring-boot:run
mvn -pl notification-service spring-boot:run
mvn -pl api-gateway spring-boot:run
```

---

## Kubernetes Deployment (minikube / kind)

The [`k8s/`](k8s/) directory provides layered manifests for deploying all 13 components into the `ecommerce` namespace:

- `k8s/00-base/` — `Namespace`, shared `ecommerce-config` `ConfigMap`, and `ecommerce-secrets` `Secret`
- `k8s/01-infra/` — `MySQL 8.0` (`5Gi` PVC + `init.sql` `ConfigMap`), `Redis`, single-node `Kafka` KRaft, `MailHog`, and `Zipkin`
- `k8s/02-platform/` — `eureka-server` and `api-gateway` (`LoadBalancer` on `:8090`)
- `k8s/03-apps/` — Domain microservices (`auth`, `product`, `order`, `inventory`, `notification`), `ecommerce-ui` (`LoadBalancer` on `:4200`), and CPU-based `HorizontalPodAutoscaler` (`minReplicas: 1`, `maxReplicas: 4`, `70%` CPU) for `order-service` and `inventory-service`

### 1. Build & Load Local Docker Images
Build all 8 application images via Docker Compose:
```bash
docker compose build
```
Load the images into your local cluster:
```bash
# For minikube:
for img in eureka-server api-gateway auth-service product-service order-service inventory-service notification-service ecommerce-ui; do
  minikube image load "ecommerce-platform-${img}:latest"
done

# Or for kind:
for img in eureka-server api-gateway auth-service product-service order-service inventory-service notification-service ecommerce-ui; do
  kind load docker-image "ecommerce-platform-${img}:latest"
done
```

### 2. Apply Manifests in Dependency Order
```bash
kubectl apply -f k8s/00-base/
kubectl apply -f k8s/01-infra/
kubectl apply -f k8s/02-platform/
kubectl apply -f k8s/03-apps/
```
*(Or apply all manifests at once with `kubectl apply -R -f k8s/`.)*

### 3. Verify Pod Readiness & Access Services
```bash
kubectl get pods -n ecommerce -w
kubectl get svc,hpa -n ecommerce
```
Once all pods are `Running` / `Ready`, expose or port-forward the UI, gateway, MailHog, and Zipkin locally:
```bash
kubectl port-forward -n ecommerce svc/ecommerce-ui 4200:4200
kubectl port-forward -n ecommerce svc/api-gateway 8090:8090
kubectl port-forward -n ecommerce svc/mailhog 8025:8025
kubectl port-forward -n ecommerce svc/zipkin 9411:9411
```
*(On `minikube`, you can also run `minikube tunnel` so `LoadBalancer` services `ecommerce-ui:4200` and `api-gateway:8090` bind directly on `localhost`.)*

---

## End-to-End API Walkthrough

All requests below target `api-gateway` on `http://localhost:8090`.

### Step 1: Register an Admin User & Authenticate
```bash
curl -s -X POST http://localhost:8090/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@ecommerce.com",
    "password": "Password123!",
    "role": "ROLE_ADMIN"
  }'
```
Save the returned `accessToken`:
```bash
ADMIN_TOKEN="<paste-accessToken-here>"
```
You can also log in (`POST /api/v1/auth/login`), rotate tokens (`POST /api/v1/auth/refresh`), or revoke a refresh token (`POST /api/v1/auth/logout`).

<details>
<summary>PowerShell equivalent for Step 1</summary>

```powershell
$adminAuth = Invoke-RestMethod -Method Post -Uri "http://localhost:8090/api/v1/auth/register" `
  -ContentType "application/json" `
  -Body '{"email":"admin@ecommerce.com","password":"Password123!","role":"ROLE_ADMIN"}'
$ADMIN_TOKEN = $adminAuth.accessToken
```

</details>

### Step 2: Create a Product & Verify Redis Cache-Aside Reads
Create a product as `ROLE_ADMIN`:
```bash
curl -s -X POST http://localhost:8090/api/v1/products \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "sku": "SKU-LAPTOP-01",
    "name": "Developer Workstation Pro",
    "description": "16-inch workstation laptop",
    "price": 1999.99
  }'
```
Fetch the product twice (`id = 1`) — the first call populates Redis (`products::1`), and the second skips MySQL:
```bash
curl -s http://localhost:8090/api/v1/products/1 -H "Authorization: Bearer $ADMIN_TOKEN"
curl -s http://localhost:8090/api/v1/products/1 -H "Authorization: Bearer $ADMIN_TOKEN"

# Inspect the cached key in Redis
docker exec -it ecommerce-redis redis-cli KEYS "products*"
```

### Step 3: Seed & Adjust Inventory Stock (Admin Operations)
Add `5` units of `SKU-LAPTOP-01` (requires `ROLE_ADMIN`):
```bash
curl -s -X POST http://localhost:8090/api/v1/inventory/stock \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "sku": "SKU-LAPTOP-01",
    "quantity": 5
  }'
```
Inspect all inventory SKUs or set an exact stock level directly (`ROLE_ADMIN`):
```bash
curl -s http://localhost:8090/api/v1/inventory -H "Authorization: Bearer $ADMIN_TOKEN"

curl -s -X PUT http://localhost:8090/api/v1/inventory/SKU-LAPTOP-01 \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"quantity": 10}'
```

### Step 4: Place Orders & Observe Saga Confirmation and Compensation
Register a customer (`ROLE_CUSTOMER` is assigned by default when `role` is omitted):
```bash
curl -s -X POST http://localhost:8090/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "customer@ecommerce.com",
    "password": "Password123!"
  }'

CUSTOMER_TOKEN="<paste-customer-accessToken-here>"
```

**Happy Path (`PENDING` → `CONFIRMED`)**: Order `2` units:
```bash
curl -i -X POST http://localhost:8090/api/v1/orders \
  -H "Authorization: Bearer $CUSTOMER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "sku": "SKU-LAPTOP-01",
    "quantity": 2,
    "unitPrice": 1999.99
  }'
```
Poll the order a moment later:
```bash
curl -s http://localhost:8090/api/v1/orders/1 -H "Authorization: Bearer $CUSTOMER_TOKEN"
# -> "status": "CONFIRMED", "deliveryStatus": "PROCESSING", "failureReason": null
```

**Compensation Path (`PENDING` → `CANCELLED`)**: Order `100` units (exceeding available stock):
```bash
curl -i -X POST http://localhost:8090/api/v1/orders \
  -H "Authorization: Bearer $CUSTOMER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "sku": "SKU-LAPTOP-01",
    "quantity": 100,
    "unitPrice": 1999.99
  }'

curl -s http://localhost:8090/api/v1/orders/2 -H "Authorization: Bearer $CUSTOMER_TOKEN"
# -> "status": "CANCELLED", "deliveryStatus": "NOT_STARTED", "failureReason": "Insufficient stock..."
```

### Step 5: Admin Master Orders & Delivery Lifecycle Updates
List all orders across customers (optionally filtered by `status=CONFIRMED`) and advance delivery milestones (`PROCESSING` → `SHIPPED` → `OUT_FOR_DELIVERY` → `DELIVERED`):
```bash
curl -s "http://localhost:8090/api/v1/orders/admin/all?status=CONFIRMED" \
  -H "Authorization: Bearer $ADMIN_TOKEN"

curl -s -X PATCH http://localhost:8090/api/v1/orders/1/delivery \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"deliveryStatus": "SHIPPED"}'
```

### Step 6: Order-Scoped Support Chat & MailHog Inspection
Customer sends a question on Order `#1`, and Admin replies (triggering a MailHog email alert to `customer@ecommerce.com`):
```bash
# Customer posts a message
curl -s -X POST http://localhost:8090/api/v1/orders/1/messages \
  -H "Authorization: Bearer $CUSTOMER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"message": "Could you share the courier tracking number?"}'

# Admin replies on Order #1
curl -s -X POST http://localhost:8090/api/v1/orders/1/messages \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"message": "Dispatched via Express Courier — tracking #EXP-9042."}'

# Read chronological thread (only order owner or ROLE_ADMIN allowed; others receive 403 Forbidden)
curl -s http://localhost:8090/api/v1/orders/1/messages \
  -H "Authorization: Bearer $CUSTOMER_TOKEN"
```
Open **MailHog** at http://localhost:8025 to inspect the live HTML emails for order confirmation/cancellation, delivery milestone updates, and admin support replies.

Open **Zipkin** at http://localhost:9411 and click **Run Query** to inspect the end-to-end distributed traces across HTTP and Kafka under a single `traceId`.

### Step 7: Verify Circuit Breaker Fallback
Simulate a downstream outage by stopping `order-service`:
```bash
docker compose stop order-service
curl -i http://localhost:8090/api/v1/orders/1 -H "Authorization: Bearer $CUSTOMER_TOKEN"
# -> HTTP/1.1 503 Service Unavailable ({"status":503,"error":"Service Unavailable","message":"Order Service is temporarily unavailable. Please try again shortly.",...})
docker compose start order-service
```

---

## Testing & Concurrency Verification

Run the full Maven test and verification suite across all 9 modules (requires Docker for Testcontainers `MySQLContainer` in `InventoryConcurrencyTest`):
```bash
mvn clean verify
```

Verify the Angular 18 production build:
```bash
cd ecommerce-ui
npm run build
```

What is verified across the test suite:
- **`inventory-service` (`InventoryConcurrencyTest`, `InventoryServiceTest`, `InventoryControllerTest`)**: Spawns **5 concurrent threads** racing via `ExecutorService` and `CountDownLatch` on a single remaining unit (`SKU-FLASH-SALE`), asserting `successCount == 1`, `availableQuantity == 0`, and `reservedQuantity == 1`, plus unit/MockMvc checks for `GET /api/v1/inventory`, `PUT /api/v1/inventory/{sku}`, and `ROLE_ADMIN` enforcement.
- **`order-service` (`OrderServiceTest`, `OrderControllerTest`, `OrderSupportServiceTest`, `OrderSupportControllerTest`)**: Verifies Saga confirmation (`CONFIRMED` + `PROCESSING`) and compensation (`CANCELLED` + `NOT_STARTED`), delivery lifecycle transitions and Kafka `delivery-events` publishing, admin RBAC (`403 Forbidden`), owner-or-admin support chat authorization (`403`/`404`/`400`), and `support-events` publishing.
- **`notification-service` (`NotificationEventConsumerTest`, `EmailNotificationServiceTest`)**: Verifies Kafka consumer idempotency across `inventory-events`, `delivery-events`, and `support-events`, HTML escaping, and MailHog `JavaMailSender` formatting.

---

## Future Roadmap

- **Kafka Dead Letter Topics (DLT) & Retries**: Add `@RetryableTopic` / DLT handlers for poison-pill events and transient serialization failures.
- **Transactional Outbox Pattern**: Persist domain events in a local outbox table with Debezium CDC or a scheduled relay for guaranteed at-least-once delivery across DB + Kafka boundaries.
- **Payment Service Integration**: Extend the Choreography Saga (`order-events` → `inventory-events` → `payment-events`) with payment authorization and inventory release compensation on payment decline.
- **Observability Stack & GitOps Packaging**: Integrate Prometheus + Grafana dashboards alongside Zipkin, and package the `k8s/` manifests into Helm charts / Kustomize overlays with environment-specific secret management.
