package com.ecommerce.order.dto;

import java.time.LocalDateTime;

public record OrderMessageResponse(
        Long id,
        Long orderId,
        Long senderId,
        String senderEmail,
        String senderRole,
        String message,
        LocalDateTime createdAt
) {}
