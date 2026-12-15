package com.mayank.media_tracker.service.external;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.mayank.media_tracker.dto.ExternalSearchResult;
import com.mayank.media_tracker.entity.MediaType;
import org.springframework.core.annotation.Order;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Component
@Order(1)
public class MangaDexProvider implements MediaSearchProvider {

    private final RestClient restClient;

    public MangaDexProvider() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(6));

        this.restClient = RestClient.builder()
                .baseUrl("https://api.mangadex.org")
                .requestFactory(factory)
                .defaultHeader("Accept", "application/json")
                .defaultHeader("User-Agent", "MediaTracker/1.0")
                .build();
    }

    @Override
    public String sourceName() {
        return "mangadex";
    }

    @Override
    public boolean supports(MediaType filterType) {
        return filterType == null
                || filterType == MediaType.MANHUA
                || filterType == MediaType.MANHWA
                || filterType == MediaType.MANGA;
    }

    @Override
    public List<ExternalSearchResult> search(String query, MediaType filterType) {
        MangaDexResponse response = restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/manga")
                        .queryParam("title", query)
                        .queryParam("limit", 12)
                        .queryParam("includes[]", "cover_art")
                        .queryParam("contentRating[]", "safe")
                        .queryParam("contentRating[]", "suggestive")
                        .queryParam("order[relevance]", "desc")
                        .build())
                .retrieve()
                .body(MangaDexResponse.class);

        if (response == null || response.data() == null) {
            return List.of();
        }

        List<ExternalSearchResult> results = new ArrayList<>();
        for (MangaDexItem item : response.data()) {
            MangaDexAttributes attr = item.attributes();
            if (attr == null) {
                continue;
            }

            String title = pickTitle(attr, query);
            if (title == null || title.isBlank()) {
                continue;
            }

            MediaType detectedType = mapLanguage(attr.originalLanguage());
            Integer totalUnits = parseChapter(attr.lastChapter());
            String coverUrl = buildCoverUrl(item.id(), item.relationships());

            results.add(new ExternalSearchResult(title, detectedType, totalUnits, coverUrl));
        }
        return results;
    }

    private MediaType mapLanguage(String lang) {
        if (lang == null) {
            return MediaType.MANGA;
        }
        String code = lang.toLowerCase(Locale.ROOT);
        if (code.startsWith("ko")) {
            return MediaType.MANHWA;
        }
        if (code.startsWith("zh")) {
            return MediaType.MANHUA;
        }
        return MediaType.MANGA;
    }

    private String pickTitle(MangaDexAttributes attr, String query) {
        if (attr.title() != null && attr.title().get("en") != null && !attr.title().get("en").isBlank()) {
            return attr.title().get("en");
        }
        String lowerQuery = query.toLowerCase(Locale.ROOT);
        String fallbackEn = null;
        if (attr.altTitles() != null) {
            for (Object alt : attr.altTitles()) {
                if (alt instanceof Map<?, ?> map) {
                    Object enObj = map.get("en");
                    if (enObj != null) {
                        String en = enObj.toString();
                        if (!en.isBlank()) {
                            if (en.toLowerCase(Locale.ROOT).contains(lowerQuery)) {
                                return en;
                            }
                            if (fallbackEn == null) {
                                fallbackEn = en;
                            }
                        }
                    }
                }
            }
        }
        if (fallbackEn != null) {
            return fallbackEn;
        }
        if (attr.title() != null && !attr.title().isEmpty()) {
            return attr.title().values().iterator().next();
        }
        return null;
    }

    private String buildCoverUrl(String mangaId, List<MangaDexRelationship> relationships) {
        if (mangaId == null || relationships == null) {
            return "";
        }
        for (MangaDexRelationship rel : relationships) {
            if ("cover_art".equals(rel.type()) && rel.attributes() != null && rel.attributes().fileName() != null) {
                return "https://uploads.mangadex.org/covers/" + mangaId + "/" + rel.attributes().fileName() + ".512.jpg";
            }
        }
        return "";
    }

    private Integer parseChapter(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            return (int) Math.floor(Double.parseDouble(raw.trim()));
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record MangaDexResponse(List<MangaDexItem> data) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record MangaDexItem(String id, MangaDexAttributes attributes, List<MangaDexRelationship> relationships) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record MangaDexAttributes(
            Map<String, String> title,
            List<Object> altTitles,
            String originalLanguage,
            String lastChapter
    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record MangaDexRelationship(String type, MangaDexRelAttributes attributes) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record MangaDexRelAttributes(String fileName) {}
}
