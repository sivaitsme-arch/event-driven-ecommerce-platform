package com.ecommerce.inventory.dto;

public record InventoryResponse(Long id, String sku, Integer availableQuantity, Integer reservedQuantity,
		Long version) {
}