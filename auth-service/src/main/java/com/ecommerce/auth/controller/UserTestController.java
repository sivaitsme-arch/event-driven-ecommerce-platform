package com.ecommerce.auth.controller;

import java.util.Map;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/users")
public class UserTestController {

	@GetMapping("/me")
	public Map<String, String> getCurrentUserHeaders(
			@RequestHeader(value = "X-User-Id", defaultValue = "missing") String userId,
			@RequestHeader(value = "X-User-Roles", defaultValue = "missing") String roles) {
		return Map.of("userId", userId, "roles", roles);
	}

	@GetMapping("/admin-check")
	@PreAuthorize("hasRole('ADMIN')")
	public Map<String, String> adminOnly() {
		return Map.of("status", "Admin access granted");
	}
}