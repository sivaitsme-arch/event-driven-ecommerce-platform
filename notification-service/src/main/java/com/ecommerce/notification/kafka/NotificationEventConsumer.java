package com.ecommerce.notification.kafka;

import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

import com.ecommerce.common.event.InventoryResultEvent;
import com.ecommerce.notification.service.EmailNotificationService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Component
@RequiredArgsConstructor
@Slf4j
public class NotificationEventConsumer {

    private final EmailNotificationService emailNotificationService;

    // Idempotency guard against duplicate Kafka redeliveries
    private final Set<Long> processedOrderIds = ConcurrentHashMap.newKeySet();

    @KafkaListener(topics = "inventory-events", groupId = "notification-service-group")
    public void handleInventoryResult(InventoryResultEvent event) {
        if (event == null || event.orderId() == null) {
            log.warn("Received invalid InventoryResultEvent: {}", event);
            return;
        }

        if (!processedOrderIds.add(event.orderId())) {
            log.debug("Duplicate notification skipped for orderId={}", event.orderId());
            return;
        }

        if (event.reserved()) {
            sendOrderConfirmedNotification(event);
        } else {
            sendOrderCancelledNotification(event);
        }

        emailNotificationService.sendOrderStatusEmail(event);
    }

    private void sendOrderConfirmedNotification(InventoryResultEvent event) {
        log.info("[NOTIFICATION -> CONFIRMED] Order #{} for {} (qty: {}) is confirmed and ready for dispatch.",
                event.orderId(), event.sku(), event.quantity());
    }

    private void sendOrderCancelledNotification(InventoryResultEvent event) {
        log.info("[NOTIFICATION -> CANCELLED] Order #{} for {} (qty: {}) was cancelled. Reason: {}",
                event.orderId(), event.sku(), event.quantity(), event.reason());
    }
}
