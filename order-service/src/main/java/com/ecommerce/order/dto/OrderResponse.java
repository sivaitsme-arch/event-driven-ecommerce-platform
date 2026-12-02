package com.ecommerce.order.dto;

import java.math.BigDecimal;
import java.time.Instant;

import com.ecommerce.order.entity.OrderStatus;

public record OrderResponse(Long id, Long userId, String sku, Integer quantity, BigDecimal totalPrice,
		OrderStatus status, String failureReason, Instant createdAt) {
}