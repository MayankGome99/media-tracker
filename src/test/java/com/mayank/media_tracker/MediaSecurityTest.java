package com.mayank.media_tracker;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = "spring.datasource.url=jdbc:h2:mem:testdb")
class MediaSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void guestCanReadLibrary() throws Exception {
        mockMvc.perform(get("/api/media"))
                .andExpect(status().isOk());
    }




    @Test
        void guestCannotDeleteMedia() throws Exception {
        mockMvc.perform(delete("/api/media/999"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void guestGetsNotFoundForMissingMedia() throws Exception {
        mockMvc.perform(get("/api/media/999"))
                .andExpect(status().isNotFound());
    }

    @Test
    void ownerGetsNotFoundForMissingMedia() throws Exception {
        mockMvc.perform(delete("/api/media/999")
                        .with(httpBasic("Mayank", "local-dev-only")))
                .andExpect(status().isNotFound());

    }
    @Test
    void ownerCanCreateMedia() throws Exception {
        mockMvc.perform(post("/api/media")
                        .with(httpBasic("Mayank", "local-dev-only"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                        {
                          "title": "One Piece",
                          "type": "ANIME",
                          "status": "IN_PROGRESS",
                          "currentProgress": 100,
                          "totalUnits": 1100,
                          "rating": 9
                        }
                        """))
                .andExpect(status().isCreated());

    }



    }