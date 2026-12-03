package com.ecommerce.gateway.filter;

import org.springframework.cloud.gateway.filter.GatewayFilter;
import org.springframework.cloud.gateway.filter.factory.AbstractGatewayFilterFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import reactor.core.publisher.Mono;

@Component
public class AuthenticationFilter extends AbstractGatewayFilterFactory<AuthenticationFilter.Config> {

	private final JwtUtil jwtUtil;

	public AuthenticationFilter(JwtUtil jwtUtil) {
		super(Config.class);
		this.jwtUtil = jwtUtil;
	}

	public static class Config {
	}

	@Override
	public GatewayFilter apply(Config config) {
		return (exchange, chain) -> {
			ServerHttpRequest request = exchange.getRequest();

			if (request.getMethod() == HttpMethod.OPTIONS) {
				return chain.filter(exchange);
			}

			if (!request.getHeaders().containsKey(HttpHeaders.AUTHORIZATION)) {
				return onError(exchange, HttpStatus.UNAUTHORIZED);
			}

			String authHeader = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
			if (authHeader == null || !authHeader.startsWith("Bearer ")) {
				return onError(exchange, HttpStatus.UNAUTHORIZED);
			}

			String token = authHeader.substring(7);
			try {
				Claims claims = jwtUtil.extractAllClaims(token);
				String userId = String.valueOf(claims.get("userId"));
				String role = String.valueOf(claims.get("role"));
				String userEmail = claims.getSubject();

				// Strip any client-spoofed headers and set trusted internal headers
				ServerHttpRequest mutatedRequest = request.mutate().headers(headers -> {
					headers.remove("X-User-Id");
					headers.remove("X-User-Roles");
					headers.remove("X-User-Email");
					headers.add("X-User-Id", userId);
					headers.add("X-User-Roles", role);
					if (userEmail != null && !userEmail.isBlank()) {
						headers.add("X-User-Email", userEmail);
					}
				}).build();

				return chain.filter(exchange.mutate().request(mutatedRequest).build());
			} catch (JwtException | IllegalArgumentException e) {
				return onError(exchange, HttpStatus.UNAUTHORIZED);
			}
		};
	}

	private Mono<Void> onError(ServerWebExchange exchange, HttpStatus status) {
		exchange.getResponse().setStatusCode(status);
		return exchange.getResponse().setComplete();
	}
}