package com.mayank.media_tracker.service.external;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.mayank.media_tracker.dto.ExternalSearchResult;
import com.mayank.media_tracker.entity.MediaType;
import org.springframework.core.annotation.Order;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Component
@Order(2)
public class AniListProvider implements MediaSearchProvider {

    private static final String ALL_QUERY = """
            query ($search: String) {
              Page(page: 1, perPage: 15) {
                media(search: $search, isAdult: false, sort: [SEARCH_MATCH, POPULARITY_DESC]) {
                  type
                  format
                  countryOfOrigin
                  title {
                    english
                    romaji
                    userPreferred
                  }
                  episodes
                  chapters
                  coverImage {
                    large
                    medium
                  }
                }
              }
            }
            """;

    private static final String TYPED_QUERY = """
            query ($search: String, $type: MediaType) {
              Page(page: 1, perPage: 15) {
                media(search: $search, type: $type, isAdult: false, sort: [SEARCH_MATCH, POPULARITY_DESC]) {
                  type
                  format
                  countryOfOrigin
                  title {
                    english
                    romaji
                    userPreferred
                  }
                  episodes
                  chapters
                  coverImage {
                    large
                    medium
                  }
                }
              }
            }
            """;

    private final RestClient restClient;

    public AniListProvider() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(6));

        this.restClient = RestClient.builder()
                .baseUrl("https://graphql.anilist.co")
                .requestFactory(factory)
                .defaultHeader("Content-Type", "application/json")
                .defaultHeader("Accept", "application/json")
                .build();
    }

    @Override
    public String sourceName() {
        return "anilist";
    }

    @Override
    public boolean supports(MediaType filterType) {
        return filterType != MediaType.WEB_SERIES;
    }

    @Override
    public List<ExternalSearchResult> search(String query, MediaType filterType) {
        Map<String, Object> variables = new HashMap<>();
        variables.put("search", query);

        String graphQl = ALL_QUERY;
        if (filterType == MediaType.ANIME || filterType == MediaType.MOVIE) {
            graphQl = TYPED_QUERY;
            variables.put("type", "ANIME");
        } else if (filterType != null) {
            graphQl = TYPED_QUERY;
            variables.put("type", "MANGA");
        }

        Map<String, Object> body = new HashMap<>();
        body.put("query", graphQl);
        body.put("variables", variables);

        AniListResponse response = restClient.post()
                .body(body)
                .retrieve()
                .body(AniListResponse.class);

        if (response == null || response.data() == null || response.data().page() == null
                || response.data().page().media() == null) {
            return List.of();
        }

        List<ExternalSearchResult> results = new ArrayList<>();
        for (AniListMedia item : response.data().page().media()) {
            String title = pickTitle(item.title());
            if (title == null || title.isBlank()) {
                continue;
            }

            MediaType detectedType = mapType(item.type(), item.format(), item.countryOfOrigin());
            Integer totalUnits = "ANIME".equalsIgnoreCase(item.type()) ? item.episodes() : item.chapters();

            String coverUrl = "";
            if (item.coverImage() != null) {
                if (item.coverImage().large() != null) {
                    coverUrl = item.coverImage().large();
                } else if (item.coverImage().medium() != null) {
                    coverUrl = item.coverImage().medium();
                }
            }

            results.add(new ExternalSearchResult(title, detectedType, totalUnits, coverUrl));
        }
        return results;
    }

    private MediaType mapType(String type, String format, String country) {
        if ("ANIME".equalsIgnoreCase(type)) {
            return "MOVIE".equalsIgnoreCase(format) ? MediaType.MOVIE : MediaType.ANIME;
        }
        if ("NOVEL".equalsIgnoreCase(format)) {
            return MediaType.NOVEL;
        }
        if ("KR".equalsIgnoreCase(country)) {
            return MediaType.MANHWA;
        }
        if ("CN".equalsIgnoreCase(country) || "TW".equalsIgnoreCase(country)) {
            return MediaType.MANHUA;
        }
        return MediaType.MANGA;
    }

    private String pickTitle(AniListTitle t) {
        if (t == null) {
            return null;
        }
        if (t.english() != null && !t.english().isBlank()) {
            return t.english();
        }
        if (t.userPreferred() != null && !t.userPreferred().isBlank()) {
            return t.userPreferred();
        }
        return t.romaji();
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record AniListResponse(AniListData data) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record AniListData(@JsonProperty("Page") AniListPage page) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record AniListPage(List<AniListMedia> media) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record AniListMedia(
            String type,
            String format,
            String countryOfOrigin,
            AniListTitle title,
            Integer episodes,
            Integer chapters,
            AniListCover coverImage
    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record AniListTitle(String english, String romaji, String userPreferred) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record AniListCover(String large, String medium) {}
}
