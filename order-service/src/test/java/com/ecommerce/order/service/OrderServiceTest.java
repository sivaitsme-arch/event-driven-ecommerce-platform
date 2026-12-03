package com.ecommerce.order.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.kafka.core.KafkaTemplate;

import com.ecommerce.common.event.InventoryResultEvent;
import com.ecommerce.common.event.OrderCreatedEvent;
import com.ecommerce.common.event.OrderDeliveryUpdatedEvent;
import com.ecommerce.order.dto.OrderRequest;
import com.ecommerce.order.dto.OrderResponse;
import com.ecommerce.order.entity.DeliveryStatus;
import com.ecommerce.order.entity.Order;
import com.ecommerce.order.entity.OrderStatus;
import com.ecommerce.order.repository.OrderRepository;

@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

	@Mock
	private OrderRepository orderRepository;

	@Mock
	private KafkaTemplate<String, Object> kafkaTemplate;

	@InjectMocks
	private OrderService orderService;

	@Test
	void shouldPersistUserEmailAndNotStartedDeliveryStatusOnPlaceOrder() {
		when(orderRepository.saveAndFlush(any(Order.class))).thenAnswer(inv -> {
			Order o = inv.getArgument(0);
			o.setId(42L);
			return o;
		});

		OrderRequest request = new OrderRequest("SKU-LAPTOP", 2, new BigDecimal("500.00"));
		OrderResponse response = orderService.placeOrder(7L, "buyer@example.com", request);

		assertThat(response.id()).isEqualTo(42L);
		assertThat(response.userEmail()).isEqualTo("buyer@example.com");
		assertThat(response.status()).isEqualTo(OrderStatus.PENDING);
		assertThat(response.deliveryStatus()).isEqualTo(DeliveryStatus.NOT_STARTED);
		assertThat(response.totalPrice()).isEqualByComparingTo("1000.00");

		ArgumentCaptor<OrderCreatedEvent> eventCaptor = ArgumentCaptor.forClass(OrderCreatedEvent.class);
		verify(kafkaTemplate).send(eq("order-events"), eq("42"), eventCaptor.capture());
		assertThat(eventCaptor.getValue().userEmail()).isEqualTo("buyer@example.com");
	}

	@Test
	void shouldSetConfirmedAndProcessingWhenInventoryReserved() {
		Order pending = Order.builder()
				.id(10L)
				.userId(1L)
				.userEmail("alice@example.com")
				.sku("SKU-1")
				.quantity(1)
				.totalPrice(new BigDecimal("99.00"))
				.status(OrderStatus.PENDING)
				.deliveryStatus(DeliveryStatus.NOT_STARTED)
				.build();
		when(orderRepository.findById(10L)).thenReturn(Optional.of(pending));

		orderService.handleInventoryResult(new InventoryResultEvent(10L, "alice@example.com", "SKU-1", 1, true, null));

		assertThat(pending.getStatus()).isEqualTo(OrderStatus.CONFIRMED);
		assertThat(pending.getDeliveryStatus()).isEqualTo(DeliveryStatus.PROCESSING);
		verify(orderRepository).save(pending);
	}

	@Test
	void shouldKeepNotStartedWhenInventoryRejected() {
		Order pending = Order.builder()
				.id(11L)
				.userId(1L)
				.userEmail("bob@example.com")
				.sku("SKU-1")
				.quantity(5)
				.totalPrice(new BigDecimal("495.00"))
				.status(OrderStatus.PENDING)
				.deliveryStatus(DeliveryStatus.NOT_STARTED)
				.build();
		when(orderRepository.findById(11L)).thenReturn(Optional.of(pending));

		orderService.handleInventoryResult(new InventoryResultEvent(11L, "bob@example.com", "SKU-1", 5, false, "Out of stock"));

		assertThat(pending.getStatus()).isEqualTo(OrderStatus.CANCELLED);
		assertThat(pending.getDeliveryStatus()).isEqualTo(DeliveryStatus.NOT_STARTED);
		assertThat(pending.getFailureReason()).isEqualTo("Out of stock");
	}

	@Test
	void shouldReturnAllOrdersOrFilteredByStatusForAdmin() {
		Order confirmed = Order.builder().id(2L).userId(1L).userEmail("a@b.com").sku("S1").quantity(1)
				.totalPrice(BigDecimal.TEN).status(OrderStatus.CONFIRMED).deliveryStatus(DeliveryStatus.SHIPPED).build();
		Order pending = Order.builder().id(1L).userId(2L).userEmail("c@d.com").sku("S2").quantity(1)
				.totalPrice(BigDecimal.TEN).status(OrderStatus.PENDING).deliveryStatus(DeliveryStatus.NOT_STARTED).build();

		when(orderRepository.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(confirmed, pending));
		when(orderRepository.findByStatusOrderByCreatedAtDesc(OrderStatus.CONFIRMED)).thenReturn(List.of(confirmed));

		assertThat(orderService.getAllOrdersForAdmin(null)).hasSize(2);
		List<OrderResponse> filtered = orderService.getAllOrdersForAdmin(OrderStatus.CONFIRMED);
		assertThat(filtered).hasSize(1);
		assertThat(filtered.get(0).deliveryStatus()).isEqualTo(DeliveryStatus.SHIPPED);
	}

	@Test
	void shouldUpdateDeliveryStatusAndPublishKafkaEventForConfirmedOrder() {
		Order confirmed = Order.builder()
				.id(55L)
				.userId(3L)
				.userEmail("customer@example.com")
				.sku("SKU-MOUSE")
				.quantity(2)
				.totalPrice(new BigDecimal("120.00"))
				.status(OrderStatus.CONFIRMED)
				.deliveryStatus(DeliveryStatus.PROCESSING)
				.build();
		when(orderRepository.findById(55L)).thenReturn(Optional.of(confirmed));
		when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

		OrderResponse updated = orderService.updateDeliveryStatus(55L, DeliveryStatus.SHIPPED);

		assertThat(updated.deliveryStatus()).isEqualTo(DeliveryStatus.SHIPPED);

		ArgumentCaptor<OrderDeliveryUpdatedEvent> eventCaptor = ArgumentCaptor.forClass(OrderDeliveryUpdatedEvent.class);
		verify(kafkaTemplate).send(eq("delivery-events"), eq("55"), eventCaptor.capture());
		assertThat(eventCaptor.getValue()).isEqualTo(
				new OrderDeliveryUpdatedEvent(55L, "customer@example.com", "SKU-MOUSE", 2, "SHIPPED"));
	}

	@Test
	void shouldRejectDeliveryUpdateWhenOrderIsNotConfirmed() {
		Order pending = Order.builder().id(56L).status(OrderStatus.PENDING).deliveryStatus(DeliveryStatus.NOT_STARTED).build();
		when(orderRepository.findById(56L)).thenReturn(Optional.of(pending));

		assertThatThrownBy(() -> orderService.updateDeliveryStatus(56L, DeliveryStatus.SHIPPED))
				.isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("CONFIRMED");
		verifyNoInteractions(kafkaTemplate);
	}
}
