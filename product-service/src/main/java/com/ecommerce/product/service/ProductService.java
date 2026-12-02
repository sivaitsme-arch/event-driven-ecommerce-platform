package com.ecommerce.product.service;

import java.util.List;

import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.ecommerce.product.dto.ProductRequest;
import com.ecommerce.product.dto.ProductResponse;
import com.ecommerce.product.entity.Product;
import com.ecommerce.product.repository.ProductRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class ProductService {

	private final ProductRepository productRepository;

	@Transactional
	public ProductResponse createProduct(ProductRequest request) {
		if (productRepository.existsBySku(request.sku())) {
			throw new IllegalArgumentException("Product SKU already exists: " + request.sku());
		}
		Product product = Product.builder().sku(request.sku()).name(request.name()).description(request.description())
				.price(request.price()).build();
		return toResponse(productRepository.save(product));
	}

	@Cacheable(value = "products", key = "#id")
	@Transactional(readOnly = true)
	public ProductResponse getProductById(Long id) {
		Product product = productRepository.findById(id)
				.orElseThrow(() -> new IllegalArgumentException("Product not found with id: " + id));
		return toResponse(product);
	}

	@Transactional(readOnly = true)
	public List<ProductResponse> getAllProducts() {
		return productRepository.findAll().stream().map(this::toResponse).toList();
	}

	@CacheEvict(value = "products", key = "#id")
	@Transactional
	public ProductResponse updateProduct(Long id, ProductRequest request) {
		Product product = productRepository.findById(id)
				.orElseThrow(() -> new IllegalArgumentException("Product not found with id: " + id));
		product.setSku(request.sku());
		product.setName(request.name());
		product.setDescription(request.description());
		product.setPrice(request.price());
		return toResponse(productRepository.save(product));
	}

	@CacheEvict(value = "products", key = "#id")
	@Transactional
	public void deleteProduct(Long id) {
		if (!productRepository.existsById(id)) {
			throw new IllegalArgumentException("Product not found with id: " + id);
		}
		productRepository.deleteById(id);
	}

	private ProductResponse toResponse(Product p) {
		return new ProductResponse(p.getId(), p.getSku(), p.getName(), p.getDescription(), p.getPrice());
	}
}