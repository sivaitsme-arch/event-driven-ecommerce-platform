package com.ecommerce.order.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ecommerce.order.entity.Order;
import com.ecommerce.order.entity.OrderStatus;

public interface OrderRepository extends JpaRepository<Order, Long> {
	List<Order> findByUserIdOrderByCreatedAtDesc(Long userId);

	List<Order> findAllByOrderByCreatedAtDesc();

	List<Order> findByStatusOrderByCreatedAtDesc(OrderStatus status);
}
