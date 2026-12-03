package com.ecommerce.notification;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

import com.ecommerce.notification.kafka.NotificationEventConsumer;

@SpringBootTest
@TestPropertySource(properties = {
        "eureka.client.enabled=false",
        "spring.kafka.listener.auto-startup=false"
})
class NotificationServiceApplicationTests {

    @Autowired
    private NotificationEventConsumer notificationEventConsumer;

    @Test
    void contextLoads() {
        assertThat(notificationEventConsumer).isNotNull();
    }
}
