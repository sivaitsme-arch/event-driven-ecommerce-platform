package com.ecommerce.order.controller;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import com.ecommerce.common.exception.GlobalExceptionHandler;
import com.ecommerce.order.dto.OrderResponse;
import com.ecommerce.order.entity.DeliveryStatus;
import com.ecommerce.order.entity.OrderStatus;
import com.ecommerce.order.service.OrderService;

@WebMvcTest(OrderController.class)
@Import(GlobalExceptionHandler.class)
class OrderControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@MockBean
	private OrderService orderService;

	@Test
	void shouldRejectNonAdminForAdminAllOrders() throws Exception {
		mockMvc.perform(get("/api/v1/orders/admin/all").header("X-User-Roles", "ROLE_CUSTOMER"))
				.andExpect(status().isForbidden());
	}

	@Test
	void shouldReturnAdminOrdersWithOptionalStatusFilter() throws Exception {
		when(orderService.getAllOrdersForAdmin(OrderStatus.CONFIRMED))
				.thenReturn(List.of(new OrderResponse(10L, 2L, "buyer@example.com", "SKU-1", 3,
						new BigDecimal("300.00"), OrderStatus.CONFIRMED, DeliveryStatus.PROCESSING, null, Instant.now())));

		mockMvc.perform(get("/api/v1/orders/admin/all")
				.param("status", "CONFIRMED")
				.header("X-User-Roles", "ROLE_ADMIN"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].id").value(10))
				.andExpect(jsonPath("$[0].userEmail").value("buyer@example.com"))
				.andExpect(jsonPath("$[0].deliveryStatus").value("PROCESSING"));
	}

	@Test
	void shouldUpdateDeliveryStatusForAdmin() throws Exception {
		when(orderService.updateDeliveryStatus(10L, DeliveryStatus.OUT_FOR_DELIVERY))
				.thenReturn(new OrderResponse(10L, 2L, "buyer@example.com", "SKU-1", 3,
						new BigDecimal("300.00"), OrderStatus.CONFIRMED, DeliveryStatus.OUT_FOR_DELIVERY, null, Instant.now()));

		mockMvc.perform(patch("/api/v1/orders/10/delivery")
				.header("X-User-Roles", "ROLE_ADMIN")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"deliveryStatus\": \"OUT_FOR_DELIVERY\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.deliveryStatus").value("OUT_FOR_DELIVERY"));
	}

	@Test
	void shouldRejectNonAdminForDeliveryStatusUpdate() throws Exception {
		mockMvc.perform(patch("/api/v1/orders/10/delivery")
				.header("X-User-Roles", "ROLE_CUSTOMER")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"deliveryStatus\": \"SHIPPED\"}"))
				.andExpect(status().isForbidden());
	}

	@Test
	void shouldReturnConflictWhenUpdatingDeliveryOnNonConfirmedOrder() throws Exception {
		when(orderService.updateDeliveryStatus(11L, DeliveryStatus.SHIPPED))
				.thenThrow(new IllegalStateException("Delivery status can only be updated for CONFIRMED orders"));

		mockMvc.perform(patch("/api/v1/orders/11/delivery")
				.header("X-User-Roles", "ROLE_ADMIN")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"deliveryStatus\": \"SHIPPED\"}"))
				.andExpect(status().isConflict());
	}
}
