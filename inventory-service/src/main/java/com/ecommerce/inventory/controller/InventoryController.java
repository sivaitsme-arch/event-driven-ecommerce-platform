package com.ecommerce.inventory.controller;

import java.util.Arrays;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.ecommerce.inventory.dto.InventoryResponse;
import com.ecommerce.inventory.dto.StockRequest;
import com.ecommerce.inventory.dto.UpdateStockRequest;
import com.ecommerce.inventory.service.InventoryService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/v1/inventory")
@RequiredArgsConstructor
public class InventoryController {

	private final InventoryService inventoryService;

	@GetMapping
	public List<InventoryResponse> getAllInventory(
			@RequestHeader(value = "X-User-Roles", defaultValue = "") String roles) {
		requireAdmin(roles);
		return inventoryService.getAllInventory();
	}

	@PostMapping("/stock")
	@ResponseStatus(HttpStatus.CREATED)
	public InventoryResponse addStock(@RequestHeader(value = "X-User-Roles", defaultValue = "") String roles,
			@Valid @RequestBody StockRequest request) {
		requireAdmin(roles);
		return inventoryService.addStock(request);
	}

	@PutMapping("/{sku}")
	public InventoryResponse updateStockLevel(@RequestHeader(value = "X-User-Roles", defaultValue = "") String roles,
			@PathVariable String sku, @Valid @RequestBody UpdateStockRequest request) {
		requireAdmin(roles);
		return inventoryService.updateStockLevel(sku, request.quantity());
	}

	@PostMapping("/reserve")
	public InventoryResponse reserveStock(@Valid @RequestBody StockRequest request) {
		return inventoryService.reserveStock(request);
	}

	@GetMapping("/{sku}")
	public InventoryResponse getStock(@PathVariable String sku) {
		return inventoryService.getStockBySku(sku);
	}

	private void requireAdmin(String roles) {
		boolean isAdmin = Arrays.stream(roles.split(","))
				.map(String::trim)
				.anyMatch("ROLE_ADMIN"::equals);
		if (!isAdmin) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin role required");
		}
	}
}