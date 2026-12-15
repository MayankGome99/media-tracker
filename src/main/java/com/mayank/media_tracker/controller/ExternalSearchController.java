package com.mayank.media_tracker.controller;

import com.mayank.media_tracker.dto.ExternalSearchResult;
import com.mayank.media_tracker.entity.MediaType;
import com.mayank.media_tracker.service.ExternalSearchService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;

import java.net.URI;
import java.time.Duration;
import java.util.List;
import java.util.Locale;

@RestController
@RequestMapping("/api/external")
public class ExternalSearchController {

    private final ExternalSearchService externalSearchService;
    private final RestClient coverClient;

    public ExternalSearchController(ExternalSearchService externalSearchService) {
        this.externalSearchService = externalSearchService;

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(6));

        this.coverClient = RestClient.builder()
                .requestFactory(factory)
                .defaultHeader("User-Agent", "MediaTracker/1.0")
                .defaultHeader("Referer", "https://mangadex.org/")
                .build();
    }

    @GetMapping("/search")
    public List<ExternalSearchResult> search(
            @RequestParam String query,
            @RequestParam(required = false) MediaType type,
            @RequestParam(required = false) String source
    ) {
        return externalSearchService.search(query, type, source);
    }

    @GetMapping("/cover")
    public ResponseEntity<byte[]> proxyCover(@RequestParam String url) {
        try {
            URI uri = URI.create(url);
            if (!"https".equalsIgnoreCase(uri.getScheme())
                    || uri.getHost() == null
                    || !"uploads.mangadex.org".equalsIgnoreCase(uri.getHost())) {
                return ResponseEntity.badRequest().build();
            }

            byte[] imageBytes = coverClient.get()
                    .uri(uri)
                    .retrieve()
                    .body(byte[].class);

            if (imageBytes == null || imageBytes.length == 0) {
                return ResponseEntity.notFound().build();
            }

            org.springframework.http.MediaType contentType = url.toLowerCase(Locale.ROOT).endsWith(".png")
                    ? org.springframework.http.MediaType.IMAGE_PNG
                    : org.springframework.http.MediaType.IMAGE_JPEG;

            return ResponseEntity.ok()
                    .contentType(contentType)
                    .cacheControl(CacheControl.maxAge(Duration.ofHours(24)).cachePublic())
                    .body(imageBytes);
        } catch (Exception ex) {
            return ResponseEntity.notFound().build();
        }
    }
}
