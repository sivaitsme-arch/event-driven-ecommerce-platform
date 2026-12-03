package com.ecommerce.order.dto;

import com.ecommerce.order.entity.DeliveryStatus;

import jakarta.validation.constraints.NotNull;

public record UpdateDeliveryStatusRequest(
        @NotNull(message = "Delivery status is required")
        DeliveryStatus deliveryStatus
) {}
