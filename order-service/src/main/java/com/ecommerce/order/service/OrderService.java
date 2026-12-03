package com.ecommerce.order.service;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.ecommerce.common.event.InventoryResultEvent;
import com.ecommerce.common.event.OrderCreatedEvent;
import com.ecommerce.common.event.OrderDeliveryUpdatedEvent;
import com.ecommerce.order.dto.OrderRequest;
import com.ecommerce.order.dto.OrderResponse;
import com.ecommerce.order.entity.DeliveryStatus;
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
	private static final String DELIVERY_EVENTS_TOPIC = "delivery-events";

	private final OrderRepository orderRepository;
	private final KafkaTemplate<String, Object> kafkaTemplate;

	@Transactional
	public OrderResponse placeOrder(Long userId, String userEmail, OrderRequest request) {
		BigDecimal totalPrice = request.unitPrice().multiply(BigDecimal.valueOf(request.quantity()));

		Order order = Order.builder()
				.userId(userId)
				.userEmail(userEmail)
				.sku(request.sku())
				.quantity(request.quantity())
				.totalPrice(totalPrice)
				.status(OrderStatus.PENDING)
				.deliveryStatus(DeliveryStatus.NOT_STARTED)
				.build();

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
				order.setDeliveryStatus(DeliveryStatus.PROCESSING);
				order.setFailureReason(null);
			} else {
				order.setStatus(OrderStatus.CANCELLED);
				order.setDeliveryStatus(DeliveryStatus.NOT_STARTED);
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

	@Transactional(readOnly = true)
	public List<OrderResponse> getAllOrdersForAdmin(OrderStatus statusFilter) {
		List<Order> orders = statusFilter == null
				? orderRepository.findAllByOrderByCreatedAtDesc()
				: orderRepository.findByStatusOrderByCreatedAtDesc(statusFilter);
		return orders.stream().map(this::toResponse).toList();
	}

	@Transactional
	public OrderResponse updateDeliveryStatus(Long orderId, DeliveryStatus nextStatus) {
		if (nextStatus == null) {
			throw new IllegalArgumentException("Delivery status is required");
		}
		Order order = orderRepository.findById(orderId)
				.orElseThrow(() -> new IllegalArgumentException("Order not found with id: " + orderId));

		if (order.getStatus() != OrderStatus.CONFIRMED) {
			throw new IllegalStateException(
					"Delivery status can only be updated for CONFIRMED orders (current status: " + order.getStatus() + ")");
		}

		order.setDeliveryStatus(nextStatus);
		Order saved = orderRepository.save(order);

		OrderDeliveryUpdatedEvent event = new OrderDeliveryUpdatedEvent(
				saved.getId(),
				saved.getUserEmail(),
				saved.getSku(),
				saved.getQuantity(),
				nextStatus.name());
		kafkaTemplate.send(DELIVERY_EVENTS_TOPIC, saved.getId().toString(), event);
		log.info("Published OrderDeliveryUpdatedEvent for orderId={}, deliveryStatus={}", saved.getId(), nextStatus);

		return toResponse(saved);
	}

	private OrderResponse toResponse(Order o) {
		DeliveryStatus delivery = o.getDeliveryStatus() != null ? o.getDeliveryStatus() : DeliveryStatus.NOT_STARTED;
		return new OrderResponse(o.getId(), o.getUserId(), o.getUserEmail(), o.getSku(), o.getQuantity(),
				o.getTotalPrice(), o.getStatus(), delivery, o.getFailureReason(), o.getCreatedAt());
	}
}
