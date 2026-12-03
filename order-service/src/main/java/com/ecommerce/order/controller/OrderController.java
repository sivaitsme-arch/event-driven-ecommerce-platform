package com.ecommerce.order.controller;

import java.util.Arrays;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.ecommerce.order.dto.OrderRequest;
import com.ecommerce.order.dto.OrderResponse;
import com.ecommerce.order.dto.UpdateDeliveryStatusRequest;
import com.ecommerce.order.entity.OrderStatus;
import com.ecommerce.order.service.OrderService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/v1/orders")
@RequiredArgsConstructor
public class OrderController {

	private final OrderService orderService;

	@PostMapping
	@ResponseStatus(HttpStatus.ACCEPTED)
	public OrderResponse placeOrder(
			@RequestHeader("X-User-Id") Long userId,
			@RequestHeader(value = "X-User-Email", required = false) String userEmail,
			@Valid @RequestBody OrderRequest request) {
		return orderService.placeOrder(userId, userEmail, request);
	}

	@GetMapping("/{id}")
	public OrderResponse getOrderById(@PathVariable Long id) {
		return orderService.getOrderById(id);
	}

	@GetMapping("/my")
	public List<OrderResponse> getMyOrders(@RequestHeader("X-User-Id") Long userId) {
		return orderService.getOrdersForUser(userId);
	}

	@GetMapping("/admin/all")
	public List<OrderResponse> getAllOrdersAdmin(
			@RequestHeader(value = "X-User-Roles", defaultValue = "") String roles,
			@RequestParam(required = false) OrderStatus status) {
		requireAdmin(roles);
		return orderService.getAllOrdersForAdmin(status);
	}

	@PatchMapping("/{id}/delivery")
	public OrderResponse updateDeliveryStatus(
			@RequestHeader(value = "X-User-Roles", defaultValue = "") String roles,
			@PathVariable Long id,
			@Valid @RequestBody UpdateDeliveryStatusRequest request) {
		requireAdmin(roles);
		return orderService.updateDeliveryStatus(id, request.deliveryStatus());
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
