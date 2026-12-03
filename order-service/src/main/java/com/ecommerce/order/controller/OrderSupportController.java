package com.ecommerce.order.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.ecommerce.order.dto.CreateOrderMessageRequest;
import com.ecommerce.order.dto.OrderMessageResponse;
import com.ecommerce.order.service.OrderSupportService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/v1/orders/{orderId}/messages")
@RequiredArgsConstructor
public class OrderSupportController {

    private final OrderSupportService orderSupportService;

    @GetMapping
    public List<OrderMessageResponse> getMessages(
            @PathVariable Long orderId,
            @RequestHeader("X-User-Id") Long userId,
            @RequestHeader(value = "X-User-Roles", defaultValue = "") String roles) {
        return orderSupportService.getMessagesForOrder(orderId, userId, roles);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public OrderMessageResponse postMessage(
            @PathVariable Long orderId,
            @RequestHeader("X-User-Id") Long userId,
            @RequestHeader(value = "X-User-Email", required = false) String userEmail,
            @RequestHeader(value = "X-User-Roles", defaultValue = "") String roles,
            @Valid @RequestBody CreateOrderMessageRequest request) {
        return orderSupportService.postMessage(orderId, userId, userEmail, roles, request.message());
    }
}
