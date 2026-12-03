package com.ecommerce.order.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.kafka.core.KafkaTemplate;

import com.ecommerce.common.event.OrderSupportMessageEvent;
import com.ecommerce.common.exception.ForbiddenException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.order.dto.OrderMessageResponse;
import com.ecommerce.order.entity.Order;
import com.ecommerce.order.entity.OrderMessage;
import com.ecommerce.order.repository.OrderMessageRepository;
import com.ecommerce.order.repository.OrderRepository;

@ExtendWith(MockitoExtension.class)
class OrderSupportServiceTest {

    @Mock
    private OrderRepository orderRepository;

    @Mock
    private OrderMessageRepository orderMessageRepository;

    @Mock
    private KafkaTemplate<String, Object> kafkaTemplate;

    @InjectMocks
    private OrderSupportService orderSupportService;

    @Test
    void shouldAllowOrderOwnerToReadMessages() {
        Order order = Order.builder().id(10L).userId(42L).userEmail("owner@example.com").build();
        OrderMessage msg = OrderMessage.builder()
                .id(1L).orderId(10L).senderId(42L).senderEmail("owner@example.com")
                .senderRole("ROLE_CUSTOMER").message("Where is my package?")
                .createdAt(LocalDateTime.now()).build();

        when(orderRepository.findById(10L)).thenReturn(Optional.of(order));
        when(orderMessageRepository.findByOrderIdOrderByCreatedAtAsc(10L)).thenReturn(List.of(msg));

        List<OrderMessageResponse> result = orderSupportService.getMessagesForOrder(10L, 42L, "ROLE_CUSTOMER");

        assertThat(result).hasSize(1);
        assertThat(result.get(0).message()).isEqualTo("Where is my package?");
    }

    @Test
    void shouldAllowAdminToReadAndReplyWithNormalizedRoleAndEmailFallback() {
        Order order = Order.builder().id(10L).userId(42L).userEmail("owner@example.com").build();
        when(orderRepository.findById(10L)).thenReturn(Optional.of(order));
        when(orderMessageRepository.saveAndFlush(any(OrderMessage.class))).thenAnswer(inv -> {
            OrderMessage saved = inv.getArgument(0);
            saved.setId(99L);
            saved.setCreatedAt(LocalDateTime.now());
            return saved;
        });

        OrderMessageResponse response = orderSupportService.postMessage(
                10L, 1L, " ", "ROLE_ADMIN", "  Shipped via express courier!  ");

        assertThat(response.id()).isEqualTo(99L);
        assertThat(response.senderRole()).isEqualTo("ROLE_ADMIN");
        assertThat(response.senderEmail()).isEqualTo("user-1@ecommerce.local");
        assertThat(response.message()).isEqualTo("Shipped via express courier!");

        ArgumentCaptor<OrderSupportMessageEvent> captor = ArgumentCaptor.forClass(OrderSupportMessageEvent.class);
        verify(kafkaTemplate).send(eq("support-events"), eq("10"), captor.capture());
        assertThat(captor.getValue()).isEqualTo(new OrderSupportMessageEvent(
                99L, 10L, "owner@example.com", "user-1@ecommerce.local", "ROLE_ADMIN", "Shipped via express courier!"));
    }

    @Test
    void shouldRejectUnauthorizedCustomerWithForbiddenException() {
        Order order = Order.builder().id(10L).userId(42L).userEmail("owner@example.com").build();
        when(orderRepository.findById(10L)).thenReturn(Optional.of(order));

        assertThatThrownBy(() -> orderSupportService.getMessagesForOrder(10L, 999L, "ROLE_CUSTOMER"))
                .isInstanceOf(ForbiddenException.class);
        assertThatThrownBy(() -> orderSupportService.postMessage(10L, 999L, "intruder@x.com", "ROLE_CUSTOMER", "Hi"))
                .isInstanceOf(ForbiddenException.class);
        verifyNoInteractions(orderMessageRepository, kafkaTemplate);
    }

    @Test
    void shouldThrowResourceNotFoundWhenOrderDoesNotExist() {
        when(orderRepository.findById(404L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> orderSupportService.getMessagesForOrder(404L, 1L, "ROLE_ADMIN"))
                .isInstanceOf(ResourceNotFoundException.class);
    }
}
