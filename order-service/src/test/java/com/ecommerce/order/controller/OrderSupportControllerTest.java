package com.ecommerce.order.controller;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import com.ecommerce.common.exception.ForbiddenException;
import com.ecommerce.common.exception.GlobalExceptionHandler;
import com.ecommerce.common.exception.ResourceNotFoundException;
import com.ecommerce.order.dto.OrderMessageResponse;
import com.ecommerce.order.service.OrderSupportService;

@WebMvcTest(OrderSupportController.class)
@Import(GlobalExceptionHandler.class)
class OrderSupportControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private OrderSupportService orderSupportService;

    @Test
    void shouldReturnMessagesForAuthorizedOwner() throws Exception {
        when(orderSupportService.getMessagesForOrder(15L, 7L, "ROLE_CUSTOMER"))
                .thenReturn(List.of(new OrderMessageResponse(
                        1L, 15L, 7L, "alice@example.com", "ROLE_CUSTOMER", "Need invoice", LocalDateTime.now())));

        mockMvc.perform(get("/api/v1/orders/15/messages")
                .header("X-User-Id", "7")
                .header("X-User-Roles", "ROLE_CUSTOMER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(1))
                .andExpect(jsonPath("$[0].senderEmail").value("alice@example.com"))
                .andExpect(jsonPath("$[0].message").value("Need invoice"));
    }

    @Test
    void shouldPostMessageForAdminAndReturnCreated() throws Exception {
        when(orderSupportService.postMessage(15L, 1L, "admin@store.com", "ROLE_ADMIN", "Invoice attached."))
                .thenReturn(new OrderMessageResponse(
                        2L, 15L, 1L, "admin@store.com", "ROLE_ADMIN", "Invoice attached.", LocalDateTime.now()));

        mockMvc.perform(post("/api/v1/orders/15/messages")
                .header("X-User-Id", "1")
                .header("X-User-Email", "admin@store.com")
                .header("X-User-Roles", "ROLE_ADMIN")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"message\": \"Invoice attached.\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(2))
                .andExpect(jsonPath("$.senderRole").value("ROLE_ADMIN"));
    }

    @Test
    void shouldReturn403ProblemDetailForUnauthorizedUser() throws Exception {
        when(orderSupportService.getMessagesForOrder(15L, 99L, "ROLE_CUSTOMER"))
                .thenThrow(new ForbiddenException("Not authorized"));

        mockMvc.perform(get("/api/v1/orders/15/messages")
                .header("X-User-Id", "99")
                .header("X-User-Roles", "ROLE_CUSTOMER"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.title").value("Forbidden"));
    }

    @Test
    void shouldReturn404WhenOrderMissing() throws Exception {
        when(orderSupportService.getMessagesForOrder(999L, 1L, "ROLE_ADMIN"))
                .thenThrow(new ResourceNotFoundException("Order not found"));

        mockMvc.perform(get("/api/v1/orders/999/messages")
                .header("X-User-Id", "1")
                .header("X-User-Roles", "ROLE_ADMIN"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.title").value("Not Found"));
    }

    @Test
    void shouldRejectBlankMessagePayload() throws Exception {
        mockMvc.perform(post("/api/v1/orders/15/messages")
                .header("X-User-Id", "7")
                .header("X-User-Roles", "ROLE_CUSTOMER")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"message\": \"   \"}"))
                .andExpect(status().isBadRequest());
    }
}
