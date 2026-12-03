package com.ecommerce.common.event;

public record OrderDeliveryUpdatedEvent(
        Long orderId,
        String userEmail,
        String sku,
        Integer quantity,
        String deliveryStatus
) {}
