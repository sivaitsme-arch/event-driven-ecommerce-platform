package com.ecommerce.inventory.kafka;

import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

import com.ecommerce.common.event.InventoryResultEvent;
import com.ecommerce.common.event.OrderCreatedEvent;
import com.ecommerce.inventory.dto.StockRequest;
import com.ecommerce.inventory.service.InventoryService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Component
@RequiredArgsConstructor
@Slf4j
public class InventoryEventConsumer {

	private static final String INVENTORY_EVENTS_TOPIC = "inventory-events";

	private final InventoryService inventoryService;
	private final KafkaTemplate<String, InventoryResultEvent> kafkaTemplate;

	@KafkaListener(topics = "order-events", groupId = "inventory-service-group")
	public void handleOrderCreated(OrderCreatedEvent event) {
		log.info("Received OrderCreatedEvent for orderId={}, sku={}, qty={}", event.orderId(), event.sku(),
				event.quantity());
		try {
			inventoryService.reserveStock(new StockRequest(event.sku(), event.quantity()));
			kafkaTemplate.send(INVENTORY_EVENTS_TOPIC, String.valueOf(event.orderId()),
					new InventoryResultEvent(event.orderId(), event.userEmail(), event.sku(), event.quantity(), true, null));
			log.info("Stock reserved and InventoryResultEvent(true) published for orderId={}", event.orderId());
		} catch (Exception ex) {
			log.warn("Inventory reservation failed for orderId={}: {}", event.orderId(), ex.getMessage());
			kafkaTemplate.send(INVENTORY_EVENTS_TOPIC, String.valueOf(event.orderId()),
					new InventoryResultEvent(event.orderId(), event.userEmail(), event.sku(), event.quantity(), false, ex.getMessage()));
		}
	}
}