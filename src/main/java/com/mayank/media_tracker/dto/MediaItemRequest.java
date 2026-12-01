package com.mayank.media_tracker.dto;

import com.mayank.media_tracker.entity.MediaType;
import com.mayank.media_tracker.entity.WatchStatus;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record MediaItemRequest(
        @NotBlank(message = "Title is Required")
        String title,

        @NotNull(message = "Media type is Required")
        MediaType type,

        @NotNull(message = "Watch status is Required")
        WatchStatus status,

        @Min(value = 0, message = "Progress cannot be Negative")
        int currentProgress,

        @Min(value = 1, message = "Total unites must be at least 1")
        Integer totalUnites,

        @Min(value = 1, message = "Rating must be between 1 and 10")
        @Max(value = 10, message = "Rating must be between 1 and 10")
        Integer rating,

        String coverImageUrl,
        String notes
) {

}
