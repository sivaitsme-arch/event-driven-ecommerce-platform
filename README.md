# Event-Driven E-Commerce Order & Inventory Platform

[![CI Build](https://github.com/sivaitsme-arch/event-driven-ecommerce-platform/actions/workflows/ci.yml/badge.svg)](https://github.com/sivaitsme-arch/event-driven-ecommerce-platform/actions/workflows/ci.yml)
[![Java](https://img.shields.io/badge/Java-17-orange?logo=openjdk&logoColor=white)](https://adoptium.net/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.3.5-6DB33F?logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![Spring Cloud](https://img.shields.io/badge/Spring%20Cloud-2023.0.3-6DB33F?logo=spring&logoColor=white)](https://spring.io/projects/spring-cloud)
[![Apache Kafka](https://img.shields.io/badge/Apache%20Kafka-3.7.0-231F20?logo=apachekafka&logoColor=white)](https://kafka.apache.org/)
[![Redis](https://img.shields.io/badge/Redis-7.2-DC382D?logo=redis&logoColor=white)](https://redis.io/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?logo=mysql&logoColor=white)](https://www.mysql.com/)
[![Resilience4j](https://img.shields.io/badge/Resilience4j-Circuit%20Breaker-blue)](https://resilience4j.readme.io/)
[![Zipkin](https://img.shields.io/badge/Zipkin-Distributed%20Tracing-FF6F00?logo=zipkin&logoColor=white)](https://zipkin.io/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)

A production-oriented, **event-driven microservices platform** built with **Java 17**, **Spring Boot 3.3.5**, **Spring Cloud**, **Apache Kafka**, **Redis**, **MySQL 8.0**, **Resilience4j**, and **Micrometer + Zipkin**. It models a complete e-commerce checkout workflow featuring **Zero-Trust Edge Security** with single-use refresh token rotation, **Cache-Aside catalog reads**, **Optimistic Locking** to eliminate flash-sale overselling, and a **Choreography-Based Order Saga** with automated compensating status transitions.

---

## Table of Contents

- [Repository Structure](#-repository-structure)
- [System Architecture](#-system-architecture)
- [Microservices & Infrastructure Directory](#-microservices--infrastructure-directory)
- [Key Architectural Flows](#-key-architectural-flows)
- [Quick Start Guide](#-quick-start-guide)
- [End-to-End API Walkthrough](#-end-to-end-api-walkthrough)
- [Testing & Concurrency Verification](#-testing--concurrency-verification)
- [Future Roadmap](#-future-roadmap)

---

## Repository Structure

Multi-module Maven monorepo managed by a shared parent POM (`com.ecommerce:ecommerce-platform`):

```text
ecommerce-platform/
├── common-lib/          # Shared RFC 7807 ProblemDetail handler & Kafka event contracts
├── eureka-server/       # Netflix Eureka Service Registry & Discovery (Port 8761)
├── api-gateway/         # Reactive Spring Cloud Gateway, JWT filter & Resilience4j (Port 8090)
├── auth-service/        # Registration, login, JWT issuance & refresh token rotation (Port 8081)
├── product-service/     # Product catalog CRUD + Redis Cache-Aside layer (Port 8082)
├── order-service/       # Order lifecycle & choreography Saga orchestrator (Port 8083)
├── inventory-service/   # Stock reservation with JPA @Version optimistic locking (Port 8084)
├── notification-service/# Event-driven HTML email notifications via Kafka & MailHog (Port 8085)
├── docker/mysql/        # Database initialization script (auth_db, product_db, order_db, inventory_db)
├── docker-compose.yml   # Single-command full-stack container orchestration
└── pom.xml              # Root Maven parent & module declarations
```

---

## System Architecture

```text
                              +-----------------------------------+
                              |     External Client / cURL        |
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
                                                   |  - order-events |
                                                   |  - inventory-   |
                                                   |    events       |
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
    Client([Client]) -->|:8090| GW[API Gateway<br/>JWT Filter + CircuitBreaker]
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

    Ord -->|OrderCreatedEvent<br/>topic: order-events| Kafka{{Apache Kafka :9092}}
    Kafka -->|order-events| Inv
    Inv -->|InventoryResultEvent<br/>topic: inventory-events| Kafka
    Kafka -->|inventory-events| Ord
    Kafka -->|inventory-events| Notif[notification-service :8085]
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
| **`common-lib`** | — | — | Shared JAR with RFC 7807 `ProblemDetail` (`GlobalExceptionHandler`) and event records (`OrderCreatedEvent`, `InventoryResultEvent`) |
| **`eureka-server`** | `8761` | In-Memory | Service registry and dynamic instance discovery for `lb://` gateway routing |
| **`api-gateway`** | `8090` | Stateless (JWT) | Reactive edge proxy, stateless JWT validation, header spoofing protection, and Resilience4j circuit breakers |
| **`auth-service`** | `8081` | MySQL (`auth_db`) | BCrypt registration, RBAC (`ROLE_CUSTOMER`, `ROLE_ADMIN`), JWT issuance, and single-use refresh token rotation |
| **`product-service`** | `8082` | MySQL (`product_db`) + Redis | Product catalog CRUD with Redis Cache-Aside (`@Cacheable` / `@CacheEvict`, 10-minute TTL) |
| **`order-service`** | `8083` | MySQL (`order_db`) + Kafka | Order creation (`202 Accepted`), Saga initiation (`order-events`), and async status reconciliation (`inventory-events`) |
| **`inventory-service`** | `8084` | MySQL (`inventory_db`) + Kafka | Stock management, flash-sale concurrency control (`@Version`), and Kafka stock reservation consumer |
| **`notification-service`** | `8085` | Kafka + SMTP (MailHog) | Independent Kafka consumer (`notification-service-group`) sending HTML order confirmation/cancellation emails via `JavaMailSender` |
| **`mysql`** | `3307` (host) / `3306` | Persistent Volume (`mysql_data`) | MySQL 8.0 hosting isolated per-service schemas initialized via `docker/mysql/init.sql` & Flyway |
| **`redis`** | `6379` | In-Memory | Distributed cache for `product-service` (`products::<id>`) |
| **`kafka`** | `9092` | KRaft Broker | Event backbone connecting `order-service`, `inventory-service`, and `notification-service` via `order-events` and `inventory-events` |
| **`mailhog`** | `1025` (SMTP) / `8025` (Web UI) | In-Memory | Local SMTP capture server and web inbox UI (`http://localhost:8025`) for inspecting rendered HTML order emails |
| **`zipkin`** | `9411` | In-Memory | Distributed trace collector visualizing end-to-end HTTP and Kafka spans |

---

## Key Architectural Flows

### 1. Security & Zero-Trust Edge Routing
1. **Stateless Edge Validation (`AuthenticationFilter`)**: All protected routes (`/api/v1/users/**`, `/api/v1/products/**`, `/api/v1/orders/**`, `/api/v1/inventory/**`) pass through `AuthenticationFilter` in `api-gateway`. The filter extracts the `Authorization: Bearer <token>` header and verifies the HMAC-SHA signature locally using `JwtUtil`—zero database calls on the hot path.
2. **Header Spoofing Prevention**: Before forwarding a verified request downstream, `AuthenticationFilter` explicitly strips any client-supplied `X-User-Id`, `X-User-Roles`, and `X-User-Email` headers and injects trusted values extracted from the verified JWT claims (`userId`, `role`, and `sub` email).
3. **Downstream RBAC**: Admin-only operations (`POST/PUT/DELETE /api/v1/products/**` and `POST /api/v1/inventory/stock`) enforce `ROLE_ADMIN` against the trusted `X-User-Roles` header.
4. **Single-Use Refresh Token Rotation (`auth-service`)**:
    - `POST /api/v1/auth/refresh` invokes `RefreshTokenService.rotateRefreshToken(...)`, which marks the presented UUID refresh token as `revoked = true` and issues a fresh access + refresh token pair.
    - **Replay-Attack Detection**: If a previously revoked refresh token is re-submitted, `RefreshTokenService` immediately executes `revokeAllUserTokens(user)` to invalidate every active session for that user and rejects the request.

### 2. Redis Cache-Aside Catalog Reads
- `product-service` configures Redis via `RedisConfig` (`@EnableCaching`) with a 10-minute TTL (`Duration.ofMinutes(10)`), null-value caching disabled, and JSON serialization (`GenericJackson2JsonRedisSerializer`).
- **Cache Hit / Miss (`@Cacheable(value = "products", key = "#id")`)**: `GET /api/v1/products/{id}` checks Redis key `products::<id>` first. On a cache miss, it queries `product_db` and populates Redis; subsequent reads are served directly from Redis without hitting MySQL.
- **Automatic Invalidation (`@CacheEvict(value = "products", key = "#id")`)**: `PUT /api/v1/products/{id}` and `DELETE /api/v1/products/{id}` evict the corresponding Redis entry atomically with the database transaction so stale prices or deleted products are never served.

### 3. Zero-Overselling Concurrency Control
- The `Inventory` JPA entity includes `@Version private Long version;`.
- Inside `InventoryService.reserveStock(StockRequest)` (`@Transactional`), checking `availableQuantity >= quantity`, deducting `availableQuantity`, incrementing `reservedQuantity`, and calling `inventoryRepository.saveAndFlush(inventory)` triggers Hibernate's optimistic lock check (`WHERE id = ? AND version = ?`).
- If concurrent checkouts read the same stock row simultaneously during a flash sale, exactly one transaction commits and increments `version`; competing transactions fail immediately with `ObjectOptimisticLockingFailureException` (mapped to `409 Conflict` / Saga compensation), preventing negative stock.

### 4. Choreography-Based Order Saga (Happy Path, Compensation & Notifications)
1. **Initiation (`POST /api/v1/orders`)**: `order-service` persists the order with `status = PENDING` in `order_db`, immediately publishes `OrderCreatedEvent(orderId, userId, userEmail, sku, quantity, totalPrice)` to Kafka topic `order-events` keyed by `orderId`, and returns `202 Accepted` to the client.
2. **Async Stock Reservation (`InventoryEventConsumer`)**: `inventory-service` consumes `OrderCreatedEvent` (`groupId = "inventory-service-group"`) and invokes `inventoryService.reserveStock(new StockRequest(event.sku(), event.quantity()))`.
3. **Outcome Event (`inventory-events`)**:
    - **Happy Path**: Reservation succeeds → `InventoryEventConsumer` publishes `InventoryResultEvent(orderId, userEmail, sku, quantity, true, null)` to `inventory-events`.
    - **Failure / Compensation**: Insufficient stock, missing SKU, or concurrency conflict throws an exception → `InventoryEventConsumer` publishes `InventoryResultEvent(orderId, userEmail, sku, quantity, false, ex.getMessage())` to `inventory-events`.
4. **Idempotent Order Reconciliation (`OrderService.handleInventoryResult`)**: `order-service` consumes `InventoryResultEvent` (`groupId = "order-service-group"`), checks `if (order.getStatus() != OrderStatus.PENDING) return;` to ignore duplicate deliveries, and transitions the order to `CONFIRMED` or `CANCELLED` (persisting `failureReason`).
5. **Parallel Email Notification (`NotificationEventConsumer`)**: `notification-service` subscribes to `inventory-events` with its own independent consumer group (`groupId = "notification-service-group"`), guards against duplicate redeliveries by `orderId`, and invokes `EmailNotificationService` (`JavaMailSender`) to deliver a rendered HTML confirmation or cancellation email to `userEmail` via MailHog (`:1025` SMTP / `:8025` Web UI).

### 5. Resilience & Distributed Observability
- **Circuit Breakers & Timeouts (`api-gateway`)**: Both `product-service` (`productServiceBreaker` → `forward:/fallback/products`) and `order-service` (`orderServiceBreaker` → `forward:/fallback/orders`) routes are wrapped with Resilience4j (`slidingWindowSize: 10`, `minimumNumberOfCalls: 5`, `failureRateThreshold: 50%`, `waitDurationInOpenState: 10s`, `timeoutDuration: 3s`). When a downstream service is unreachable or slow, `FallbackController` returns a clean `503 Service Unavailable` JSON payload (`status`, `error`, `message`, `timestamp`).
- **End-to-End Distributed Tracing**: All six edge and domain services (`api-gateway`, `auth-service`, `product-service`, `order-service`, `inventory-service`, `notification-service`) use `micrometer-tracing-bridge-brave` and `zipkin-reporter-brave` with `1.0` sampling probability (`100%`) and structured log correlation (`[%X{traceId:-},%X{spanId:-}]`). `order-service`, `inventory-service`, and `notification-service` enable `spring.kafka.template.observation-enabled: true` and/or `spring.kafka.listener.observation-enabled: true`, preserving the exact same `traceId` across HTTP and Kafka boundaries into Zipkin (`:9411`).

---

## Quick Start Guide

### Prerequisites
- **Docker Desktop** (with Docker Compose v2+)
- **Java 17+** & **Maven 3.9+** (only required for local IDE runs or running tests outside Docker)

### Option A: One-Command Full-Stack Startup (Docker Compose)
> **Note:** If you previously ran standalone infrastructure containers (`ecommerce-mysql`, `ecommerce-redis`, `ecommerce-kafka`, `ecommerce-zipkin`), stop them first so ports `3307`, `6379`, `9092`, `9411`, and `8761` do not collide.

```bash
docker compose up --build -d
```

Wait ~30–60 seconds for `mysql` and `eureka-server` healthchecks to turn green and all services to register, then verify:
- **Eureka Dashboard:** http://localhost:8761 *(confirm `API-GATEWAY`, `AUTH-SERVICE`, `PRODUCT-SERVICE`, `ORDER-SERVICE`, `INVENTORY-SERVICE`, and `NOTIFICATION-SERVICE` are `UP`)*
- **API Gateway Base URL:** http://localhost:8090
- **MailHog Web Inbox UI:** http://localhost:8025 *(inspect rendered HTML order confirmation & cancellation emails)*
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
Save the returned `accessToken` and `refreshToken`:
```bash
ADMIN_TOKEN="<paste-accessToken-here>"
```
You can also log in anytime (`POST /api/v1/auth/login`), rotate tokens (`POST /api/v1/auth/refresh`), or revoke a refresh token (`POST /api/v1/auth/logout`).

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
Fetch the product twice (`id = 1`) — the first call populates Redis (`products::1`), and the second skips the MySQL query:
```bash
curl -s http://localhost:8090/api/v1/products/1 -H "Authorization: Bearer $ADMIN_TOKEN"
curl -s http://localhost:8090/api/v1/products/1 -H "Authorization: Bearer $ADMIN_TOKEN"

# Inspect the cached key in Redis
docker exec -it ecommerce-redis redis-cli KEYS "products*"
```

### Step 3: Seed Inventory Stock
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

**Happy Path (`PENDING` → `CONFIRMED`)**: Order `2` units (within the `5` available):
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
The response returns `HTTP/1.1 202 Accepted` with `"status": "PENDING"`. Poll the order a moment later:
```bash
curl -s http://localhost:8090/api/v1/orders/1 -H "Authorization: Bearer $CUSTOMER_TOKEN"
# -> "status": "CONFIRMED", "failureReason": null
```

**Compensation Path (`PENDING` → `CANCELLED`)**: Order `10` units (exceeding the `3` remaining):
```bash
curl -i -X POST http://localhost:8090/api/v1/orders \
  -H "Authorization: Bearer $CUSTOMER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "sku": "SKU-LAPTOP-01",
    "quantity": 10,
    "unitPrice": 1999.99
  }'

curl -s http://localhost:8090/api/v1/orders/2 -H "Authorization: Bearer $CUSTOMER_TOKEN"
# -> "status": "CANCELLED", "failureReason": "Insufficient stock for SKU: SKU-LAPTOP-01. Available: 3"
```
Open **MailHog** at http://localhost:8025 to view the live rendered HTML order confirmation and cancellation emails sent to `customer@ecommerce.com`.

Open **Zipkin** at http://localhost:9411 and click **Run Query** to inspect the full distributed trace linking `api-gateway` → `order-service` → Kafka (`order-events`) → `inventory-service` → Kafka (`inventory-events`) → `order-service` & `notification-service` under a single `traceId`.

### Step 5: Verify Circuit Breaker Fallback
Simulate a downstream outage by stopping `order-service` and sending a request through `api-gateway`:
```bash
docker compose stop order-service
curl -i http://localhost:8090/api/v1/orders/1 -H "Authorization: Bearer $CUSTOMER_TOKEN"
# -> HTTP/1.1 503 Service Unavailable ({"status":503,"error":"Service Unavailable","message":"Order Service is temporarily unavailable. Please try again shortly.",...})
docker compose start order-service
```

---

## Testing & Concurrency Verification

`inventory-service` includes `InventoryConcurrencyTest`, an integration test that uses `ExecutorService` and `CountDownLatch` to synchronize **5 concurrent threads** racing to reserve the **single remaining item** (`SKU-FLASH-SALE`):

1. Ensure MySQL (`3307`) is running with `inventory_db` initialized (`docker compose up -d mysql`).
2. Execute the concurrency test:
   ```bash
   mvn -pl inventory-service -am test -Dtest=InventoryConcurrencyTest
   ```
3. Expected assertions:
   - **Exactly 1 thread succeeds** (`successCount == 1`)
   - Competing threads fail cleanly with `ObjectOptimisticLockingFailureException` (or insufficient stock after commit)
   - Final database state is `availableQuantity == 0` and `reservedQuantity == 1` — never negative.

---

## Future Roadmap

- **Kafka Dead Letter Topics (DLT) & Retries**: Add `@RetryableTopic` / DLT handlers for poison-pill events and transient serialization failures.
- **Transactional Outbox Pattern**: Persist `OrderCreatedEvent` and `InventoryResultEvent` in a local outbox table with Debezium CDC or a scheduled relay for guaranteed at-least-once delivery across DB + Kafka boundaries.
- **Payment Service Integration**: Extend the Choreography Saga (`order-events` → `inventory-events` → `payment-events`) with payment authorization and inventory release compensation on payment decline.
- **Observability Stack & Kubernetes Deployment**: Integrate Prometheus + Grafana dashboards alongside Zipkin, and provide Helm charts / Kubernetes manifests with Horizontal Pod Autoscaling.
