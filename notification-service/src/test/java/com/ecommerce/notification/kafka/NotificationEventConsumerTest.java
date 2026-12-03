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
import com.ecommerce.common.event.OrderDeliveryUpdatedEvent;
import com.ecommerce.common.event.OrderSupportMessageEvent;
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

    @Test
    void shouldForwardDeliveryUpdatedEventAndDeduplicatePerStatus(CapturedOutput output) {
        OrderDeliveryUpdatedEvent shipped = new OrderDeliveryUpdatedEvent(201L, "alice@example.com", "SKU-LAPTOP-1", 1, "SHIPPED");
        OrderDeliveryUpdatedEvent shippedDup = new OrderDeliveryUpdatedEvent(201L, "alice@example.com", "SKU-LAPTOP-1", 1, "SHIPPED");
        OrderDeliveryUpdatedEvent delivered = new OrderDeliveryUpdatedEvent(201L, "alice@example.com", "SKU-LAPTOP-1", 1, "DELIVERED");

        consumer.handleDeliveryUpdated(shipped);
        consumer.handleDeliveryUpdated(shippedDup);
        consumer.handleDeliveryUpdated(delivered);

        assertThat(output.getOut()).contains("[NOTIFICATION -> DELIVERY SHIPPED] Order #201");
        assertThat(output.getOut()).contains("[NOTIFICATION -> DELIVERY DELIVERED] Order #201");
        verify(emailNotificationService).sendDeliveryUpdateEmail(shipped);
        verify(emailNotificationService).sendDeliveryUpdateEmail(delivered);
        verifyNoMoreInteractions(emailNotificationService);
    }

    @Test
    void shouldIgnoreInvalidDeliveryEvents() {
        consumer.handleDeliveryUpdated(null);
        consumer.handleDeliveryUpdated(new OrderDeliveryUpdatedEvent(null, "a@b.com", "SKU-1", 1, "SHIPPED"));
        consumer.handleDeliveryUpdated(new OrderDeliveryUpdatedEvent(202L, "a@b.com", "SKU-1", 1, " "));

        verifyNoInteractions(emailNotificationService);
    }

    @Test
    void shouldSendSupportReplyEmailOnlyOnceForAdminReplies(CapturedOutput output) {
        OrderSupportMessageEvent adminReply = new OrderSupportMessageEvent(
                501L, 77L, "buyer@example.com", "admin@store.com", "ROLE_ADMIN", "Your parcel has left the hub.");
        OrderSupportMessageEvent duplicate = new OrderSupportMessageEvent(
                501L, 77L, "buyer@example.com", "admin@store.com", "ROLE_ADMIN", "Your parcel has left the hub.");
        OrderSupportMessageEvent customerMsg = new OrderSupportMessageEvent(
                502L, 77L, "buyer@example.com", "buyer@example.com", "ROLE_CUSTOMER", "Thanks!");

        consumer.handleSupportMessage(adminReply);
        consumer.handleSupportMessage(duplicate);
        consumer.handleSupportMessage(customerMsg);

        assertThat(output.getOut()).contains("[NOTIFICATION -> SUPPORT REPLY] Admin replied on Order #77 (messageId=501)");
        verify(emailNotificationService).sendSupportReplyEmail(adminReply);
        verifyNoMoreInteractions(emailNotificationService);
    }
}
