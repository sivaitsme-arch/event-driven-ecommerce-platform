package com.ecommerce.inventory.controller;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import com.ecommerce.common.exception.GlobalExceptionHandler;
import com.ecommerce.inventory.dto.InventoryResponse;
import com.ecommerce.inventory.service.InventoryService;

@WebMvcTest(InventoryController.class)
@Import(GlobalExceptionHandler.class)
class InventoryControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@MockBean
	private InventoryService inventoryService;

	@Test
	void shouldRejectNonAdminForGetAllInventory() throws Exception {
		mockMvc.perform(get("/api/v1/inventory").header("X-User-Roles", "ROLE_CUSTOMER"))
				.andExpect(status().isForbidden());
	}

	@Test
	void shouldReturnAllInventoryForAdmin() throws Exception {
		when(inventoryService.getAllInventory())
				.thenReturn(List.of(new InventoryResponse(1L, "SKU-1", 12, 3, 1L)));

		mockMvc.perform(get("/api/v1/inventory").header("X-User-Roles", "ROLE_ADMIN"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].sku").value("SKU-1"))
				.andExpect(jsonPath("$[0].availableQuantity").value(12))
				.andExpect(jsonPath("$[0].reservedQuantity").value(3));
	}

	@Test
	void shouldUpdateStockLevelForAdmin() throws Exception {
		when(inventoryService.updateStockLevel("SKU-1", 40))
				.thenReturn(new InventoryResponse(1L, "SKU-1", 40, 3, 2L));

		mockMvc.perform(put("/api/v1/inventory/SKU-1")
				.header("X-User-Roles", "ROLE_ADMIN")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"quantity\": 40}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.availableQuantity").value(40));
	}

	@Test
	void shouldRejectNegativeQuantityInPutStock() throws Exception {
		mockMvc.perform(put("/api/v1/inventory/SKU-1")
				.header("X-User-Roles", "ROLE_ADMIN")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"quantity\": -5}"))
				.andExpect(status().isBadRequest());
	}

	@Test
	void shouldRejectNonAdminForPutStock() throws Exception {
		mockMvc.perform(put("/api/v1/inventory/SKU-1")
				.header("X-User-Roles", "ROLE_CUSTOMER")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"quantity\": 10}"))
				.andExpect(status().isForbidden());
	}
}
