package com.mayank.media_tracker.service;

import com.mayank.media_tracker.dto.ExternalSearchResult;
import com.mayank.media_tracker.entity.MediaType;
import com.mayank.media_tracker.service.external.MediaSearchProvider;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClientException;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@Service
public class ExternalSearchService {

    private static final long CACHE_TTL_MS = 5 * 60 * 1000L;

    private final List<MediaSearchProvider> providers;
    private final ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor();
    private final Map<String, CacheEntry> cache = new ConcurrentHashMap<>();

    public ExternalSearchService(List<MediaSearchProvider> providers) {
        this.providers = providers;
    }

    public List<ExternalSearchResult> search(String query, MediaType filterType, String source) {
        if (query == null || query.trim().length() < 2) {
            return List.of();
        }

        String cleanedQuery = query.trim();
        String normalizedSource = (source == null || source.isBlank()) ? "all" : source.trim().toLowerCase(Locale.ROOT);
        String cacheKey = cleanedQuery.toLowerCase(Locale.ROOT)
                + "|" + (filterType == null ? "ALL" : filterType.name())
                + "|" + normalizedSource;

        CacheEntry cached = cache.get(cacheKey);
        if (cached != null && cached.expiresAt() > System.currentTimeMillis()) {
            return cached.results();
        }

        boolean explicitSource = !"all".equals(normalizedSource);
        List<MediaSearchProvider> activeProviders = new ArrayList<>();
        for (MediaSearchProvider provider : providers) {
            if (explicitSource && !provider.sourceName().equalsIgnoreCase(normalizedSource)) {
                continue;
            }
            if (!explicitSource && !provider.supports(filterType)) {
                continue;
            }
            activeProviders.add(provider);
        }

        if (activeProviders.isEmpty()) {
            return List.of();
        }

        int count = activeProviders.size();
        ProviderOutcome[] outcomes = new ProviderOutcome[count];
        CompletableFuture<?>[] futures = new CompletableFuture<?>[count];

        for (int i = 0; i < count; i++) {
            final int index = i;
            final MediaSearchProvider provider = activeProviders.get(i);
            futures[i] = CompletableFuture.runAsync(() -> {
                try {
                    MediaType effectiveFilter = provider.supports(filterType) ? filterType : null;
                    List<ExternalSearchResult> items = provider.search(cleanedQuery, effectiveFilter);
                    outcomes[index] = new ProviderOutcome(items, effectiveFilter, null);
                } catch (Exception ex) {
                    System.err.println("[ExternalSearch] Provider '" + provider.sourceName()
                            + "' failed: " + ex.getClass().getSimpleName() + " - " + ex.getMessage());
                    outcomes[index] = new ProviderOutcome(List.of(), null, ex);
                }
            }, executor);
        }

        CompletableFuture.allOf(futures).join();

        Map<String, ExternalSearchResult> merged = new LinkedHashMap<>();
        int failed = 0;
        RestClientException lastClientError = null;

        for (ProviderOutcome outcome : outcomes) {
            if (outcome == null) {
                continue;
            }
            if (outcome.error() != null) {
                failed++;
                if (outcome.error() instanceof RestClientException rce) {
                    lastClientError = rce;
                }
                continue;
            }
            for (ExternalSearchResult item : outcome.items()) {
                if (outcome.effectiveFilter() == null || item.type() == outcome.effectiveFilter()) {
                    putUnique(merged, item);
                }
            }
        }

        if (failed == count) {
            if (lastClientError != null) {
                throw lastClientError;
            }
            throw new RestClientException("All external search providers failed.");
        }

        List<ExternalSearchResult> finalResults = new ArrayList<>(merged.values());
        if (cache.size() > 100) {
            cache.clear();
        }
        cache.put(cacheKey, new CacheEntry(finalResults, System.currentTimeMillis() + CACHE_TTL_MS));
        return finalResults;
    }

    private void putUnique(Map<String, ExternalSearchResult> map, ExternalSearchResult item) {
        String normalized = item.title().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
        String key = normalized + "::" + item.type().name();
        map.putIfAbsent(key, item);
    }

    private record CacheEntry(List<ExternalSearchResult> results, long expiresAt) {}

    private record ProviderOutcome(List<ExternalSearchResult> items, MediaType effectiveFilter, Exception error) {}
}
