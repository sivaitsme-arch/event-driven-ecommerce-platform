package com.ecommerce.notification.service;

import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import com.ecommerce.common.event.InventoryResultEvent;
import com.ecommerce.common.event.OrderDeliveryUpdatedEvent;
import com.ecommerce.common.event.OrderSupportMessageEvent;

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

    public void sendDeliveryUpdateEmail(OrderDeliveryUpdatedEvent event) {
        if (event.userEmail() == null || event.userEmail().isBlank()) {
            log.warn("Skipping delivery email for orderId={}: userEmail is missing", event.orderId());
            return;
        }

        String formattedStatus = formatStatus(event.deliveryStatus());
        String subject = "Order #" + event.orderId() + " — " + formattedStatus;
        String htmlBody = buildDeliveryHtmlTemplate(event, formattedStatus);

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, "UTF-8");
            helper.setFrom("orders@ecommerce-platform.local");
            helper.setTo(event.userEmail());
            helper.setSubject(subject);
            helper.setText(htmlBody, true);
            mailSender.send(message);
            log.info("Sent delivery update ({}) email to {} for orderId={}",
                    event.deliveryStatus(), event.userEmail(), event.orderId());
        } catch (MessagingException | MailException e) {
            log.error("Failed to send delivery update email for orderId={} to {}", event.orderId(), event.userEmail(), e);
        }
    }

    public void sendSupportReplyEmail(OrderSupportMessageEvent event) {
        if (event.customerEmail() == null || event.customerEmail().isBlank()) {
            log.warn("Skipping support reply email for orderId={}: customerEmail is missing", event.orderId());
            return;
        }

        String subject = "New Support Reply on Order #" + event.orderId();
        String htmlBody = buildSupportReplyHtmlTemplate(event);

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, "UTF-8");
            helper.setFrom("support@ecommerce-platform.local");
            helper.setTo(event.customerEmail());
            helper.setSubject(subject);
            helper.setText(htmlBody, true);
            mailSender.send(message);
            log.info("Sent support reply email to {} for orderId={}, messageId={}",
                    event.customerEmail(), event.orderId(), event.messageId());
        } catch (MessagingException | MailException e) {
            log.error("Failed to send support reply email for orderId={} to {}",
                    event.orderId(), event.customerEmail(), e);
        }
    }

    private String buildSupportReplyHtmlTemplate(OrderSupportMessageEvent event) {
        String safeSender = event.senderEmail() != null ? HtmlUtils.htmlEscape(event.senderEmail()) : "Support Team";
        String safePreview = event.messagePreview() != null ? HtmlUtils.htmlEscape(event.messagePreview()) : "";

        return """
                <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 24px auto; border: 1px solid #E2E8F0; border-radius: 8px; padding: 24px; color: #1E293B;">
                  <div style="margin-bottom: 16px;">
                    <span style="background: #EEF4FA; color: #1E4E79; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600;">SUPPORT REPLY</span>
                  </div>
                  <h2 style="margin: 0 0 8px; font-size: 18px;">New Reply on Order #%d</h2>
                  <p style="margin: 0 0 16px; color: #64748B; font-size: 13px;">From: <strong>%s</strong></p>
                  <blockquote style="margin: 0; padding: 12px 16px; background: #F8FAFC; border-left: 3px solid #111827; border-radius: 4px; color: #1E293B; font-size: 14px; line-height: 1.5;">
                    %s
                  </blockquote>
                </div>
                """.formatted(event.orderId(), safeSender, safePreview);
    }

    private String formatStatus(String status) {
        if (status == null) {
            return "Updated";
        }
        return switch (status) {
            case "NOT_STARTED" -> "Not Started";
            case "PROCESSING" -> "Processing";
            case "SHIPPED" -> "Shipped";
            case "OUT_FOR_DELIVERY" -> "Out for Delivery";
            case "DELIVERED" -> "Delivered";
            default -> status.replace('_', ' ');
        };
    }

    private String buildDeliveryHtmlTemplate(OrderDeliveryUpdatedEvent event, String formattedStatus) {
        boolean delivered = "DELIVERED".equals(event.deliveryStatus());
        String badgeBg = delivered ? "#ECFDF5" : "#EEF4FA";
        String badgeColor = delivered ? "#065F46" : "#1E4E79";
        String safeSku = event.sku() != null ? HtmlUtils.htmlEscape(event.sku()) : "";
        String safeStatus = HtmlUtils.htmlEscape(formattedStatus);
        String messageText = switch (event.deliveryStatus() != null ? event.deliveryStatus() : "") {
            case "PROCESSING" -> "Your order is being prepared and packed for shipment.";
            case "SHIPPED" -> "Your package has left our fulfillment center and is on the way.";
            case "OUT_FOR_DELIVERY" -> "Your order is out for delivery with a local courier today.";
            case "DELIVERED" -> "Your order has been delivered. Thank you for shopping with us!";
            default -> "Your order delivery status has been updated.";
        };

        return """
                <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 24px auto; border: 1px solid #E2E8F0; border-radius: 8px; padding: 24px; color: #1E293B;">
                  <div style="margin-bottom: 16px;">
                    <span style="background: %s; color: %s; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600;">%s</span>
                  </div>
                  <h2 style="margin: 0 0 8px; font-size: 18px;">Order #%d Delivery Update</h2>
                  <p style="margin: 0 0 16px; color: #64748B; font-size: 14px;">SKU: <strong>%s</strong> &middot; Quantity: <strong>%d</strong></p>
                  <p style="color: #334155;">%s</p>
                </div>
                """.formatted(badgeBg, badgeColor, safeStatus, event.orderId(), safeSku, event.quantity(), messageText);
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
