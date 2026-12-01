package com.mayank.media_tracker.dto;

import com.mayank.media_tracker.entity.MediaType;
import com.mayank.media_tracker.entity.WatchStatus;

public record MediaItemResponse(
    Long id,
    String title,
    MediaType type,
    WatchStatus status,
    int currentProgress,
    Integer totalUnites,
    Integer rating,
    String coverImageUrl,
    String notes
) {
}
