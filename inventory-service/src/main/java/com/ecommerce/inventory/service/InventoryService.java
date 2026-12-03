package com.ecommerce.inventory.service;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.ecommerce.inventory.dto.InventoryResponse;
import com.ecommerce.inventory.dto.StockRequest;
import com.ecommerce.inventory.entity.Inventory;
import com.ecommerce.inventory.repository.InventoryRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class InventoryService {

	private final InventoryRepository inventoryRepository;

	@Transactional
	public InventoryResponse addStock(StockRequest request) {
		Inventory inventory = inventoryRepository.findBySku(request.sku()).map(existing -> {
			existing.setAvailableQuantity(existing.getAvailableQuantity() + request.quantity());
			return existing;
		}).orElseGet(() -> Inventory.builder().sku(request.sku()).availableQuantity(request.quantity())
				.reservedQuantity(0).build());

		return toResponse(inventoryRepository.save(inventory));
	}

	@Transactional
	public InventoryResponse reserveStock(StockRequest request) {
		Inventory inventory = inventoryRepository.findBySku(request.sku())
				.orElseThrow(() -> new IllegalArgumentException("Inventory not found for SKU: " + request.sku()));

		if (inventory.getAvailableQuantity() < request.quantity()) {
			throw new IllegalStateException("Insufficient stock for SKU: " + request.sku() + ". Available: "
					+ inventory.getAvailableQuantity());
		}

		inventory.setAvailableQuantity(inventory.getAvailableQuantity() - request.quantity());
		inventory.setReservedQuantity(inventory.getReservedQuantity() + request.quantity());

		// Triggers Hibernate @Version check on commit
		return toResponse(inventoryRepository.saveAndFlush(inventory));
	}

	@Transactional(readOnly = true)
	public InventoryResponse getStockBySku(String sku) {
		Inventory inventory = inventoryRepository.findBySku(sku)
				.orElseThrow(() -> new IllegalArgumentException("Inventory not found for SKU: " + sku));
		return toResponse(inventory);
	}

	@Transactional(readOnly = true)
	public List<InventoryResponse> getAllInventory() {
		return inventoryRepository.findAllByOrderBySkuAsc().stream().map(this::toResponse).toList();
	}

	@Transactional
	public InventoryResponse updateStockLevel(String sku, Integer availableQuantity) {
		if (availableQuantity == null || availableQuantity < 0) {
			throw new IllegalArgumentException("Available quantity must be non-negative");
		}
		Inventory inventory = inventoryRepository.findBySku(sku)
				.orElseGet(() -> Inventory.builder().sku(sku).availableQuantity(0).reservedQuantity(0).build());
		inventory.setAvailableQuantity(availableQuantity);
		return toResponse(inventoryRepository.save(inventory));
	}

	private InventoryResponse toResponse(Inventory inv) {
		return new InventoryResponse(inv.getId(), inv.getSku(), inv.getAvailableQuantity(), inv.getReservedQuantity(),
				inv.getVersion());
	}
}