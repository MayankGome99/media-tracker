package com.mayank.media_tracker.repository;

import com.mayank.media_tracker.entity.MediaItem;
import com.mayank.media_tracker.entity.MediaType;
import com.mayank.media_tracker.entity.WatchStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.awt.print.Pageable;
import java.util.List;

public interface MediaItemRepository extends JpaRepository<MediaItem, Long> {

    List<MediaItem> findByType(MediaType type);

    List<MediaItem> findByStatus(WatchStatus status);

    List<MediaItem> findByTitleContainingIgnoreCase(String title);
}
