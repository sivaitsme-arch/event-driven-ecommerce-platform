package com.ecommerce.inventory.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.ecommerce.inventory.dto.InventoryResponse;
import com.ecommerce.inventory.entity.Inventory;
import com.ecommerce.inventory.repository.InventoryRepository;

@ExtendWith(MockitoExtension.class)
class InventoryServiceTest {

	@Mock
	private InventoryRepository inventoryRepository;

	@InjectMocks
	private InventoryService inventoryService;

	@Test
	void shouldReturnAllInventoryOrderedBySku() {
		Inventory itemA = Inventory.builder().id(1L).sku("SKU-A").availableQuantity(10).reservedQuantity(2).version(1L).build();
		Inventory itemB = Inventory.builder().id(2L).sku("SKU-B").availableQuantity(3).reservedQuantity(0).version(0L).build();
		when(inventoryRepository.findAllByOrderBySkuAsc()).thenReturn(List.of(itemA, itemB));

		List<InventoryResponse> result = inventoryService.getAllInventory();

		assertThat(result).hasSize(2);
		assertThat(result.get(0).sku()).isEqualTo("SKU-A");
		assertThat(result.get(0).availableQuantity()).isEqualTo(10);
		assertThat(result.get(1).sku()).isEqualTo("SKU-B");
		assertThat(result.get(1).availableQuantity()).isEqualTo(3);
	}

	@Test
	void shouldUpdateExistingStockLevelDirectly() {
		Inventory existing = Inventory.builder().id(1L).sku("SKU-LAPTOP").availableQuantity(5).reservedQuantity(2).version(1L).build();
		when(inventoryRepository.findBySku("SKU-LAPTOP")).thenReturn(Optional.of(existing));
		when(inventoryRepository.save(any(Inventory.class))).thenAnswer(inv -> inv.getArgument(0));

		InventoryResponse updated = inventoryService.updateStockLevel("SKU-LAPTOP", 0);

		assertThat(updated.availableQuantity()).isEqualTo(0);
		assertThat(updated.reservedQuantity()).isEqualTo(2);
		verify(inventoryRepository).save(existing);
	}

	@Test
	void shouldCreateInventoryRecordWhenUpdatingUnseededSku() {
		when(inventoryRepository.findBySku("SKU-NEW")).thenReturn(Optional.empty());
		when(inventoryRepository.save(any(Inventory.class))).thenAnswer(inv -> inv.getArgument(0));

		InventoryResponse created = inventoryService.updateStockLevel("SKU-NEW", 25);

		assertThat(created.sku()).isEqualTo("SKU-NEW");
		assertThat(created.availableQuantity()).isEqualTo(25);
		assertThat(created.reservedQuantity()).isEqualTo(0);
	}

	@Test
	void shouldRejectNegativeStockLevel() {
		assertThatThrownBy(() -> inventoryService.updateStockLevel("SKU-A", -1))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("non-negative");
	}
}
