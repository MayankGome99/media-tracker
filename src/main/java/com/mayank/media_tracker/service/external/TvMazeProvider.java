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

@Component
@Order(3)
public class TvMazeProvider implements MediaSearchProvider {

    private final RestClient restClient;

    public TvMazeProvider() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(5));

        this.restClient = RestClient.builder()
                .baseUrl("https://api.tvmaze.com")
                .requestFactory(factory)
                .defaultHeader("Accept", "application/json")
                .build();
    }

    @Override
    public String sourceName() {
        return "tvmaze";
    }

    @Override
    public boolean supports(MediaType filterType) {
        return filterType == null || filterType == MediaType.WEB_SERIES;
    }

    @Override
    public List<ExternalSearchResult> search(String query, MediaType filterType) {
        TvMazeItem[] items = restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/search/shows")
                        .queryParam("q", query)
                        .build())
                .retrieve()
                .body(TvMazeItem[].class);

        if (items == null) {
            return List.of();
        }

        List<ExternalSearchResult> results = new ArrayList<>();
        int limit = Math.min(items.length, 10);
        for (int i = 0; i < limit; i++) {
            TvMazeShow show = items[i].show();
            if (show == null || show.name() == null || show.name().isBlank()) {
                continue;
            }

            String coverUrl = "";
            if (show.image() != null) {
                if (show.image().medium() != null) {
                    coverUrl = show.image().medium();
                } else if (show.image().original() != null) {
                    coverUrl = show.image().original();
                }
            }

            results.add(new ExternalSearchResult(show.name(), MediaType.WEB_SERIES, null, coverUrl));
        }
        return results;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record TvMazeItem(TvMazeShow show) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record TvMazeShow(String name, TvMazeImage image) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record TvMazeImage(String medium, String original) {}
}
