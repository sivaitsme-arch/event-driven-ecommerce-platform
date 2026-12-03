package com.ecommerce.common.event;

public record OrderSupportMessageEvent(
        Long messageId,
        Long orderId,
        String customerEmail,
        String senderEmail,
        String senderRole,
        String messagePreview
) {}
