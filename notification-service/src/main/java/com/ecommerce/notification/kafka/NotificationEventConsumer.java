package com.ecommerce.notification.kafka;

import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

import com.ecommerce.common.event.InventoryResultEvent;
import com.ecommerce.common.event.OrderDeliveryUpdatedEvent;
import com.ecommerce.common.event.OrderSupportMessageEvent;
import com.ecommerce.notification.service.EmailNotificationService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Component
@RequiredArgsConstructor
@Slf4j
public class NotificationEventConsumer {

    private final EmailNotificationService emailNotificationService;

    // Idempotency guards against duplicate Kafka redeliveries
    private final Set<Long> processedOrderIds = ConcurrentHashMap.newKeySet();
    private final Set<String> processedDeliveryKeys = ConcurrentHashMap.newKeySet();
    private final Set<String> processedSupportKeys = ConcurrentHashMap.newKeySet();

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

    @KafkaListener(topics = "delivery-events", groupId = "notification-service-group")
    public void handleDeliveryUpdated(OrderDeliveryUpdatedEvent event) {
        if (event == null || event.orderId() == null
                || event.deliveryStatus() == null || event.deliveryStatus().isBlank()) {
            log.warn("Received invalid OrderDeliveryUpdatedEvent: {}", event);
            return;
        }

        String idempotencyKey = event.orderId() + ":" + event.deliveryStatus();
        if (!processedDeliveryKeys.add(idempotencyKey)) {
            log.debug("Duplicate delivery notification skipped for key={}", idempotencyKey);
            return;
        }

        log.info("[NOTIFICATION -> DELIVERY {}] Order #{} for {} (qty: {}) status updated.",
                event.deliveryStatus(), event.orderId(), event.sku(), event.quantity());
        emailNotificationService.sendDeliveryUpdateEmail(event);
    }

    @KafkaListener(topics = "support-events", groupId = "notification-service-group")
    public void handleSupportMessage(OrderSupportMessageEvent event) {
        if (event == null || event.messageId() == null || event.orderId() == null) {
            log.warn("Received invalid OrderSupportMessageEvent: {}", event);
            return;
        }

        if (!"ROLE_ADMIN".equals(event.senderRole())) {
            log.debug("Skipping customer support email alert for non-admin messageId={}", event.messageId());
            return;
        }

        if (event.customerEmail() == null || event.customerEmail().isBlank()) {
            log.warn("Skipping support reply email for orderId={}: customerEmail is missing", event.orderId());
            return;
        }

        String idempotencyKey = "support:" + event.messageId();
        if (!processedSupportKeys.add(idempotencyKey)) {
            log.debug("Duplicate support notification skipped for key={}", idempotencyKey);
            return;
        }

        log.info("[NOTIFICATION -> SUPPORT REPLY] Admin replied on Order #{} (messageId={})",
                event.orderId(), event.messageId());
        emailNotificationService.sendSupportReplyEmail(event);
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
