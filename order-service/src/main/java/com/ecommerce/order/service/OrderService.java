package com.ecommerce.order.service;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.ecommerce.common.event.InventoryResultEvent;
import com.ecommerce.common.event.OrderCreatedEvent;
import com.ecommerce.order.dto.OrderRequest;
import com.ecommerce.order.dto.OrderResponse;
import com.ecommerce.order.entity.Order;
import com.ecommerce.order.entity.OrderStatus;
import com.ecommerce.order.repository.OrderRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Service
@RequiredArgsConstructor
@Slf4j
public class OrderService {

	private static final String ORDER_EVENTS_TOPIC = "order-events";

	private final OrderRepository orderRepository;
	private final KafkaTemplate<String, OrderCreatedEvent> kafkaTemplate;

	@Transactional
	public OrderResponse placeOrder(Long userId, String userEmail, OrderRequest request) {
		BigDecimal totalPrice = request.unitPrice().multiply(BigDecimal.valueOf(request.quantity()));

		Order order = Order.builder().userId(userId).sku(request.sku()).quantity(request.quantity())
				.totalPrice(totalPrice).status(OrderStatus.PENDING).build();

		Order savedOrder = orderRepository.saveAndFlush(order);

		OrderCreatedEvent event = new OrderCreatedEvent(savedOrder.getId(), savedOrder.getUserId(), userEmail,
				savedOrder.getSku(), savedOrder.getQuantity(), savedOrder.getTotalPrice());

		kafkaTemplate.send(ORDER_EVENTS_TOPIC, String.valueOf(savedOrder.getId()), event);
		log.info("Published OrderCreatedEvent for orderId={}, sku={}, qty={}", savedOrder.getId(), savedOrder.getSku(),
				savedOrder.getQuantity());

		return toResponse(savedOrder);
	}

	@KafkaListener(topics = "inventory-events", groupId = "order-service-group")
	@Transactional
	public void handleInventoryResult(InventoryResultEvent event) {
		log.info("Received InventoryResultEvent for orderId={}, reserved={}, reason={}", event.orderId(),
				event.reserved(), event.reason());

		orderRepository.findById(event.orderId()).ifPresent(order -> {
			if (order.getStatus() != OrderStatus.PENDING) {
				return; // Idempotency guard: ignore duplicate events
			}
			if (event.reserved()) {
				order.setStatus(OrderStatus.CONFIRMED);
				order.setFailureReason(null);
			} else {
				order.setStatus(OrderStatus.CANCELLED);
				order.setFailureReason(event.reason());
			}
			orderRepository.save(order);
		});
	}

	@Transactional(readOnly = true)
	public OrderResponse getOrderById(Long orderId) {
		Order order = orderRepository.findById(orderId)
				.orElseThrow(() -> new IllegalArgumentException("Order not found with id: " + orderId));
		return toResponse(order);
	}

	@Transactional(readOnly = true)
	public List<OrderResponse> getOrdersForUser(Long userId) {
		return orderRepository.findByUserIdOrderByCreatedAtDesc(userId).stream().map(this::toResponse).toList();
	}

	private OrderResponse toResponse(Order o) {
		return new OrderResponse(o.getId(), o.getUserId(), o.getSku(), o.getQuantity(), o.getTotalPrice(),
				o.getStatus(), o.getFailureReason(), o.getCreatedAt());
	}
}