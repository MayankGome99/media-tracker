package com.mayank.media_tracker.dto;

import com.mayank.media_tracker.entity.MediaType;

public record ExternalSearchResult(
        String title,
        MediaType type,
        Integer totalUnits,
        String coverImageUrl
) {
}
