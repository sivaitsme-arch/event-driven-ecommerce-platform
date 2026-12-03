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

        verifyNoInteractions(mailSender);
    }
}
