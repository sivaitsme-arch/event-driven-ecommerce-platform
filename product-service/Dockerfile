# Stage 1: Build with Maven & Java 17
FROM maven:3.9.9-eclipse-temurin-17 AS build
WORKDIR /workspace

# Copy parent POM and all modules so multi-module resolution succeeds
COPY pom.xml .
COPY common-lib ./common-lib
COPY eureka-server ./eureka-server
COPY api-gateway ./api-gateway
COPY auth-service ./auth-service
COPY product-service ./product-service
COPY order-service ./order-service
COPY inventory-service ./inventory-service
COPY notification-service ./notification-service

ARG MODULE_NAME
RUN mvn clean package -pl ${MODULE_NAME} -am -DskipTests

# Stage 2: Lightweight JRE Runtime
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
ARG MODULE_NAME
COPY --from=build /workspace/${MODULE_NAME}/target/*.jar app.jar
ENTRYPOINT ["java", "-jar", "app.jar"]
