package com.ecommerce.common.event;

public record InventoryResultEvent(Long orderId, String sku, Integer quantity, boolean reserved, String reason) {
}