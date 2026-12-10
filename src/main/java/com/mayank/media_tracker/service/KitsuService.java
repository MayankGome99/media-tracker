package com.mayank.media_tracker.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.mayank.media_tracker.dto.ExternalSearchResult;
import com.mayank.media_tracker.entity.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

@Service
public class KitsuService {

    private final RestClient restClient;

    public KitsuService() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(5));

        this.restClient = RestClient.builder()
                .baseUrl("https://kitsu.app/api/edge")
                .requestFactory(factory)
                .defaultHeader("Accept", "application/vnd.api+json")
                .build();
    }

    public List<ExternalSearchResult> search(String query, MediaType type) {
        if (type == MediaType.WEB_SERIES) {
            return List.of();
        }

        String endpoint = (type == MediaType.ANIME) ? "/anime" : "/manga";

        KitsuResponse response = restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path(endpoint)
                        .queryParam("filter[text]", query)
                        .queryParam("page[limit]", 5)
                        .build())
                .retrieve()
                .body(KitsuResponse.class);

        if (response == null || response.data() == null) {
            return List.of();
        }

        List<ExternalSearchResult> results = new ArrayList<>();
        for (KitsuItem item : response.data()) {
            KitsuAttributes attr = item.attributes();
            if (attr == null) {
                continue;
            }

            Integer totalUnits = (type == MediaType.ANIME) ? attr.episodeCount() : attr.chapterCount();

            String coverUrl = "";
            if (attr.posterImage() != null) {
                if (attr.posterImage().medium() != null) {
                    coverUrl = attr.posterImage().medium();
                } else if (attr.posterImage().original() != null) {
                    coverUrl = attr.posterImage().original();
                }
            }

            results.add(new ExternalSearchResult(
                    attr.canonicalTitle(),
                    type,
                    totalUnits,
                    coverUrl
            ));
        }

        return results;
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record KitsuResponse(List<KitsuItem> data) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record KitsuItem(KitsuAttributes attributes) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record KitsuAttributes(
            String canonicalTitle,
            Integer episodeCount,
            Integer chapterCount,
            KitsuPosterImage posterImage
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record KitsuPosterImage(String medium, String original) {
    }
}
