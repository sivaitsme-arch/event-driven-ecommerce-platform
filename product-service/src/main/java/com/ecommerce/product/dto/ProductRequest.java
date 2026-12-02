package com.ecommerce.product.dto;

import java.math.BigDecimal;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record ProductRequest(@NotBlank(message = "SKU is required") String sku,

		@NotBlank(message = "Product name is required") String name,

		String description,

		@NotNull(message = "Price is required") @Positive(message = "Price must be greater than zero") BigDecimal price) {
}