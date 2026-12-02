package com.ecommerce.gateway.controller;

import java.time.Instant;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import reactor.core.publisher.Mono;

@RestController
@RequestMapping("/fallback")
public class FallbackController {

	@RequestMapping("/orders")
	public Mono<ResponseEntity> orderServiceFallback() {
		return Mono.just(ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
				.body(Map.of("status", 503, "error", "Service Unavailable", "message",
						"Order Service is temporarily unavailable. Please try again shortly.", "timestamp",
						Instant.now().toString())));
	}

	@RequestMapping("/products")
	public Mono<ResponseEntity> productServiceFallback() {
		return Mono.just(ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
				.body(Map.of("status", 503, "error", "Service Unavailable", "message",
						"Product Catalog is temporarily unavailable. Please try again shortly.", "timestamp",
						Instant.now().toString())));
	}
}