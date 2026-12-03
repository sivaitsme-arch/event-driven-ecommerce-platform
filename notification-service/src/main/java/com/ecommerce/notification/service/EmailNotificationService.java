package com.ecommerce.notification.service;

import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import com.ecommerce.common.event.InventoryResultEvent;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Service
@RequiredArgsConstructor
@Slf4j
public class EmailNotificationService {

    private final JavaMailSender mailSender;

    public void sendOrderStatusEmail(InventoryResultEvent event) {
        if (event.userEmail() == null || event.userEmail().isBlank()) {
            log.warn("Skipping email for orderId={}: userEmail is missing", event.orderId());
            return;
        }

        String subject = event.reserved()
                ? "Order #" + event.orderId() + " Confirmed — " + event.sku()
                : "Order #" + event.orderId() + " Cancelled — Stock Unavailable";

        String htmlBody = buildHtmlTemplate(event);

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, "UTF-8");
            helper.setFrom("orders@ecommerce-platform.local");
            helper.setTo(event.userEmail());
            helper.setSubject(subject);
            helper.setText(htmlBody, true);
            mailSender.send(message);
            log.info("Sent {} email to {} for orderId={}",
                    event.reserved() ? "CONFIRMED" : "CANCELLED", event.userEmail(), event.orderId());
        } catch (MessagingException | MailException e) {
            log.error("Failed to send email for orderId={} to {}", event.orderId(), event.userEmail(), e);
        }
    }

    private String buildHtmlTemplate(InventoryResultEvent event) {
        String badgeBg = event.reserved() ? "#ECFDF5" : "#FEF2F2";
        String badgeColor = event.reserved() ? "#065F46" : "#991B1B";
        String statusText = event.reserved() ? "CONFIRMED" : "CANCELLED";
        String safeSku = event.sku() != null ? HtmlUtils.htmlEscape(event.sku()) : "";
        String safeReason = event.reason() != null ? HtmlUtils.htmlEscape(event.reason()) : "Unavailable";
        String detailRow = event.reserved()
                ? "<p style='color:#334155;'>Your inventory has been reserved and your order is queued for dispatch.</p>"
                : "<p style='color:#991B1B;'><strong>Cancellation Reason:</strong> " + safeReason + "</p>";

        return """
                <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 24px auto; border: 1px solid #E2E8F0; border-radius: 8px; padding: 24px; color: #1E293B;">
                  <div style="margin-bottom: 16px;">
                    <span style="background: %s; color: %s; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600;">%s</span>
                  </div>
                  <h2 style="margin: 0 0 8px; font-size: 18px;">Order #%d Update</h2>
                  <p style="margin: 0 0 16px; color: #64748B; font-size: 14px;">SKU: <strong>%s</strong> &middot; Quantity: <strong>%d</strong></p>
                  %s
                </div>
                """.formatted(badgeBg, badgeColor, statusText, event.orderId(), safeSku, event.quantity(), detailRow);
    }
}
