package com.ecommerce.common.event;

import java.math.BigDecimal;

public record OrderCreatedEvent(
        Long orderId,
        Long userId,
        String userEmail,
        String sku,
        Integer quantity,
        BigDecimal totalPrice
) {}
