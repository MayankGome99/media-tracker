package com.mayank.media_tracker.service.external;

import com.mayank.media_tracker.dto.ExternalSearchResult;
import com.mayank.media_tracker.entity.MediaType;

import java.util.List;

public interface MediaSearchProvider {
    String sourceName();
    boolean supports(MediaType filterType);
    List<ExternalSearchResult> search(String query, MediaType filterType);
}
