package com.ecommerce.notification.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Properties;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mail.javamail.JavaMailSender;

import com.ecommerce.common.event.InventoryResultEvent;
import com.ecommerce.common.event.OrderDeliveryUpdatedEvent;
import com.ecommerce.common.event.OrderSupportMessageEvent;

import jakarta.mail.Address;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;

@ExtendWith(MockitoExtension.class)
class EmailNotificationServiceTest {

    @Mock
    private JavaMailSender mailSender;

    @InjectMocks
    private EmailNotificationService emailNotificationService;

    @Test
    void shouldSendConfirmedHtmlEmail() throws Exception {
        MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
        InventoryResultEvent event = new InventoryResultEvent(101L, "alice@example.com", "SKU-LAPTOP-1", 2, true, null);

        emailNotificationService.sendOrderStatusEmail(event);

        verify(mailSender).send(mimeMessage);
        assertThat(mimeMessage.getSubject()).isEqualTo("Order #101 Confirmed — SKU-LAPTOP-1");
        assertThat(mimeMessage.getAllRecipients()).extracting(Address::toString).containsExactly("alice@example.com");
        assertThat(mimeMessage.getContent().toString())
                .contains("CONFIRMED")
                .contains("Order #101 Update")
                .contains("SKU-LAPTOP-1")
                .contains("queued for dispatch");
    }

    @Test
    void shouldSendCancelledHtmlEmailWithReason() throws Exception {
        MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
        InventoryResultEvent event = new InventoryResultEvent(102L, "bob@example.com", "SKU-PHONE-2", 5, false, "Insufficient stock");

        emailNotificationService.sendOrderStatusEmail(event);

        verify(mailSender).send(mimeMessage);
        assertThat(mimeMessage.getSubject()).isEqualTo("Order #102 Cancelled — Stock Unavailable");
        assertThat(mimeMessage.getAllRecipients()).extracting(Address::toString).containsExactly("bob@example.com");
        assertThat(mimeMessage.getContent().toString())
                .contains("CANCELLED")
                .contains("Order #102 Update")
                .contains("Insufficient stock");
    }

    @Test
    void shouldSkipEmailWhenUserEmailIsMissing() {
        emailNotificationService.sendOrderStatusEmail(new InventoryResultEvent(103L, null, "SKU-1", 1, true, null));
        emailNotificationService.sendOrderStatusEmail(new InventoryResultEvent(104L, "   ", "SKU-1", 1, false, "Out of stock"));
        emailNotificationService.sendDeliveryUpdateEmail(new OrderDeliveryUpdatedEvent(105L, null, "SKU-1", 1, "SHIPPED"));

        verifyNoInteractions(mailSender);
    }

    @Test
    void shouldSendDeliveryUpdateHtmlEmailWithEscapedSku() throws Exception {
        MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
        OrderDeliveryUpdatedEvent event = new OrderDeliveryUpdatedEvent(
                305L, "buyer@example.com", "SKU-<TEST>", 2, "OUT_FOR_DELIVERY");

        emailNotificationService.sendDeliveryUpdateEmail(event);

        verify(mailSender).send(mimeMessage);
        assertThat(mimeMessage.getSubject()).isEqualTo("Order #305 — Out for Delivery");
        assertThat(mimeMessage.getAllRecipients()).extracting(Address::toString).containsExactly("buyer@example.com");
        assertThat(mimeMessage.getContent().toString())
                .contains("Out for Delivery")
                .contains("Order #305 Delivery Update")
                .contains("SKU-&lt;TEST&gt;")
                .contains("out for delivery");
    }

    @Test
    void shouldSendSupportReplyHtmlEmailWithEscapedPreview() throws Exception {
        MimeMessage mimeMessage = new MimeMessage(Session.getInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(mimeMessage);
        OrderSupportMessageEvent event = new OrderSupportMessageEvent(
                88L, 412L, "customer@example.com", "support@store.com", "ROLE_ADMIN", "See <details> & tracking #99");

        emailNotificationService.sendSupportReplyEmail(event);

        verify(mailSender).send(mimeMessage);
        assertThat(mimeMessage.getSubject()).isEqualTo("New Support Reply on Order #412");
        assertThat(mimeMessage.getAllRecipients()).extracting(Address::toString).containsExactly("customer@example.com");
        assertThat(mimeMessage.getContent().toString())
                .contains("New Reply on Order #412")
                .contains("support@store.com")
                .contains("See &lt;details&gt; &amp; tracking #99");
    }
}
