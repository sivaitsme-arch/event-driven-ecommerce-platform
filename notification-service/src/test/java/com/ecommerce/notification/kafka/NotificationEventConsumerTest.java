package com.ecommerce.notification.kafka;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import com.ecommerce.common.event.InventoryResultEvent;
import com.ecommerce.notification.service.EmailNotificationService;

@ExtendWith({ MockitoExtension.class, OutputCaptureExtension.class })
class NotificationEventConsumerTest {

    @Mock
    private EmailNotificationService emailNotificationService;

    @InjectMocks
    private NotificationEventConsumer consumer;

    @Test
    void shouldLogConfirmedNotificationWhenInventoryReserved(CapturedOutput output) {
        InventoryResultEvent event = new InventoryResultEvent(101L, "alice@example.com", "SKU-LAPTOP-1", 2, true, null);

        consumer.handleInventoryResult(event);

        assertThat(output.getOut())
                .contains("[NOTIFICATION -> CONFIRMED] Order #101 for SKU-LAPTOP-1 (qty: 2) is confirmed and ready for dispatch.");
        verify(emailNotificationService).sendOrderStatusEmail(event);
    }

    @Test
    void shouldLogCancelledNotificationWhenInventoryNotReserved(CapturedOutput output) {
        InventoryResultEvent event = new InventoryResultEvent(102L, "bob@example.com", "SKU-PHONE-2", 5, false, "Insufficient stock");

        consumer.handleInventoryResult(event);

        assertThat(output.getOut())
                .contains("[NOTIFICATION -> CANCELLED] Order #102 for SKU-PHONE-2 (qty: 5) was cancelled. Reason: Insufficient stock");
        verify(emailNotificationService).sendOrderStatusEmail(event);
    }

    @Test
    void shouldSkipDuplicateNotificationsForSameOrderId(CapturedOutput output) {
        InventoryResultEvent first = new InventoryResultEvent(103L, "carol@example.com", "SKU-ITEM-3", 1, true, null);
        InventoryResultEvent duplicate = new InventoryResultEvent(103L, "carol@example.com", "SKU-ITEM-3", 1, true, null);

        consumer.handleInventoryResult(first);
        consumer.handleInventoryResult(duplicate);

        int occurrences = output.getOut().split("\\[NOTIFICATION -> CONFIRMED\\] Order #103", -1).length - 1;
        assertThat(occurrences).isEqualTo(1);
        verify(emailNotificationService).sendOrderStatusEmail(first);
        verifyNoMoreInteractions(emailNotificationService);
    }

    @Test
    void shouldIgnoreInvalidEventsGracefully(CapturedOutput output) {
        consumer.handleInventoryResult(null);
        consumer.handleInventoryResult(new InventoryResultEvent(null, "dave@example.com", "SKU-ITEM-4", 1, true, null));

        assertThat(output.getOut()).doesNotContain("[NOTIFICATION ->");
        verifyNoInteractions(emailNotificationService);
    }
}
