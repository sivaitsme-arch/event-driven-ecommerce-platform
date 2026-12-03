package com.ecommerce.order.service;

import java.util.Arrays;
import java.util.List;
import java.util.Objects;

import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.ecommerce.common.event.OrderSupportMessageEvent;
import com.ecommerce.common.exception.ForbiddenException;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.order.dto.OrderMessageResponse;
import com.ecommerce.order.entity.Order;
import com.ecommerce.order.entity.OrderMessage;
import com.ecommerce.order.repository.OrderMessageRepository;
import com.ecommerce.order.repository.OrderRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Service
@RequiredArgsConstructor
@Slf4j
public class OrderSupportService {

    private static final String SUPPORT_EVENTS_TOPIC = "support-events";

    private final OrderRepository orderRepository;
    private final OrderMessageRepository orderMessageRepository;
    private final KafkaTemplate<String, Object> kafkaTemplate;

    @Transactional(readOnly = true)
    public List<OrderMessageResponse> getMessagesForOrder(Long orderId, Long requesterId, String requesterRoles) {
        Order order = fetchAndAuthorize(orderId, requesterId, requesterRoles);
        return orderMessageRepository.findByOrderIdOrderByCreatedAtAsc(order.getId()).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public OrderMessageResponse postMessage(
            Long orderId,
            Long senderId,
            String senderEmail,
            String senderRoles,
            String message) {
        Order order = fetchAndAuthorize(orderId, senderId, senderRoles);

        String normalizedRole = isAdmin(senderRoles) ? "ROLE_ADMIN" : "ROLE_CUSTOMER";
        String resolvedEmail = (senderEmail == null || senderEmail.isBlank())
                ? "user-" + senderId + "@ecommerce.local"
                : senderEmail.trim();

        OrderMessage entity = OrderMessage.builder()
                .orderId(order.getId())
                .senderId(senderId)
                .senderEmail(resolvedEmail)
                .senderRole(normalizedRole)
                .message(message.trim())
                .build();

        OrderMessage saved = orderMessageRepository.saveAndFlush(entity);

        OrderSupportMessageEvent event = new OrderSupportMessageEvent(
                saved.getId(),
                order.getId(),
                order.getUserEmail(),
                saved.getSenderEmail(),
                saved.getSenderRole(),
                saved.getMessage());

        kafkaTemplate.send(SUPPORT_EVENTS_TOPIC, order.getId().toString(), event);
        log.info("Published OrderSupportMessageEvent for orderId={}, messageId={}, senderRole={}",
                order.getId(), saved.getId(), saved.getSenderRole());

        return toResponse(saved);
    }

    private Order fetchAndAuthorize(Long orderId, Long requesterId, String requesterRoles) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));

        if (!isAdmin(requesterRoles) && !Objects.equals(order.getUserId(), requesterId)) {
            throw new ForbiddenException("You are not authorized to access support messages for order #" + orderId);
        }
        return order;
    }

    private boolean isAdmin(String roles) {
        if (roles == null || roles.isBlank()) {
            return false;
        }
        return Arrays.stream(roles.split(","))
                .map(String::trim)
                .anyMatch("ROLE_ADMIN"::equals);
    }

    private OrderMessageResponse toResponse(OrderMessage m) {
        return new OrderMessageResponse(
                m.getId(),
                m.getOrderId(),
                m.getSenderId(),
                m.getSenderEmail(),
                m.getSenderRole(),
                m.getMessage(),
                m.getCreatedAt());
    }
}
