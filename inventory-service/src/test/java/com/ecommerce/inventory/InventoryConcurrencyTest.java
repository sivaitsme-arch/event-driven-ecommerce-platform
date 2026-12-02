package com.ecommerce.inventory;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.orm.ObjectOptimisticLockingFailureException;

import com.ecommerce.inventory.dto.InventoryResponse;
import com.ecommerce.inventory.dto.StockRequest;
import com.ecommerce.inventory.repository.InventoryRepository;
import com.ecommerce.inventory.service.InventoryService;

@SpringBootTest
class InventoryConcurrencyTest {

    @Autowired
    private InventoryService inventoryService;

    @Autowired
    private InventoryRepository inventoryRepository;

    @Test
    void shouldPreventOversellingUnderConcurrentReservations() throws InterruptedException {
        String testSku = "SKU-FLASH-SALE";
        inventoryRepository.findBySku(testSku).ifPresent(inventoryRepository::delete);

        // Seed exactly 1 item in stock
        inventoryService.addStock(new StockRequest(testSku, 1));

        int threadCount = 5;
        ExecutorService executor = Executors.newFixedThreadPool(threadCount);
        CountDownLatch readyLatch = new CountDownLatch(threadCount);
        CountDownLatch startLatch = new CountDownLatch(1);
        CountDownLatch doneLatch = new CountDownLatch(threadCount);

        AtomicInteger successCount = new AtomicInteger(0);
        AtomicInteger optimisticLockFailures = new AtomicInteger(0);

        for (int i = 0; i < threadCount; i++) {
            executor.submit(() -> {
                readyLatch.countDown();
                try {
                    startLatch.await(); // Wait until all 5 threads are ready at the starting line
                    inventoryService.reserveStock(new StockRequest(testSku, 1));
                    successCount.incrementAndGet();
                } catch (ObjectOptimisticLockingFailureException e) {
                    optimisticLockFailures.incrementAndGet();
                } catch (Exception e) {
                    // Any subsequent thread reading availableQuantity == 0 after commit
                } finally {
                    doneLatch.countDown();
                }
            });
        }

        readyLatch.await();
        startLatch.countDown(); // Fire all 5 threads simultaneously
        doneLatch.await();
        executor.shutdown();

        InventoryResponse finalStock = inventoryService.getStockBySku(testSku);
        System.out.println("Successes: " + successCount.get()
                + ", OptimisticLockFailures: " + optimisticLockFailures.get()
                + ", Final Available: " + finalStock.availableQuantity());

        assertEquals(1, successCount.get(), "Exactly 1 thread must succeed in reserving the single item");
        assertEquals(0, finalStock.availableQuantity(), "Available stock must be 0, never negative");
        assertEquals(1, finalStock.reservedQuantity(), "Reserved stock must be 1");
    }
}