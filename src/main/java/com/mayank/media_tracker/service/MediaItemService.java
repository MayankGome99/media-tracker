package com.mayank.media_tracker.service;

import com.mayank.media_tracker.dto.MediaItemRequest;
import com.mayank.media_tracker.dto.MediaItemResponse;
import com.mayank.media_tracker.entity.MediaItem;
import com.mayank.media_tracker.exception.ResourceNotFoundException;
import com.mayank.media_tracker.repository.MediaItemRepository;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;


@Service
public class MediaItemService {

    private final MediaItemRepository repository;

    public MediaItemService(MediaItemRepository repository) {
        this.repository = repository;
    }

    public MediaItemResponse create(MediaItemRequest request) {
        MediaItem item = new MediaItem(
                request.title(),
                request.type(),
                request.status(),
                request.currentProgress(),
                request.totalUnites(),
                request.rating(),
                request.coverImageUrl(),
                request.notes()
        );
        MediaItem saved = repository.save(item);
        return toResponse(saved);
    }
    public List<MediaItemResponse> getAll() {
        List<MediaItem> items = repository.findAll();
        List<MediaItemResponse> responses = new ArrayList<>();

        for (MediaItem item : items) {
            responses.add(toResponse(item));
        }
        return responses;
    }

    public MediaItemResponse getById(long id) {
        MediaItem item = repository.findById(id)
        .orElseThrow(()-> new ResourceNotFoundException("Media item not found with id: " + id));
        return toResponse(item);
    }

    public MediaItemResponse update(Long id , MediaItemRequest request) {
        MediaItem existing = repository.findById(id)
                .orElseThrow(()-> new ResourceNotFoundException("Media item not found with id: " + id));

        existing.setTitle(request.title());
        existing.setType(request.type());
        existing.setCurrentProgress(request.currentProgress());
        existing.setTotalUnits(request.totalUnites());
        existing.setRating(request.rating());
        existing.setCoverImageUrl(request.coverImageUrl());
        existing.setNotes(request.notes());

        MediaItem saved = repository.save(existing);
        return toResponse(saved);
    }

    public void delete(long id) {
        if (repository.existsById(id)) {
            throw new ResourceNotFoundException("Media item with id: " + id + " not found");
        }
        repository.deleteById(id);
    }

    private MediaItemResponse toResponse(MediaItem item) {
        return new MediaItemResponse(
                item.getId(),
                item.getTitle(),
                item.getType(),
                item.getStatus(),
                item.getCurrentProgress(),
                item.getTotalUnits(),
                item.getRating(),
                item.getCoverImageUrl(),
                item.getNotes()
        );
    }

}
