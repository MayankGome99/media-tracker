package com.mayank.media_tracker.controller;

import com.mayank.media_tracker.dto.MediaItemRequest;
import com.mayank.media_tracker.dto.MediaItemResponse;
import com.mayank.media_tracker.entity.MediaType;
import com.mayank.media_tracker.entity.WatchStatus;
import com.mayank.media_tracker.service.MediaItemService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/media")
public class MediaItemController {

    private final MediaItemService service;

    public MediaItemController(MediaItemService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<MediaItemResponse> create(@Valid @RequestBody MediaItemRequest request) {
        MediaItemResponse created = service.create(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping
    public ResponseEntity<List<MediaItemResponse>> getAll(
            @RequestParam(required = false) MediaType type,
            @RequestParam(required = false) WatchStatus status,
            @RequestParam(required = false) String search
    ) {
        if (search != null && !search.isBlank()) {
            return ResponseEntity.ok(service.searchByTitle(search));
        }
        if (type != null) {
            return ResponseEntity.ok(service.getByType(type));
        }
        if (status != null) {
            return ResponseEntity.ok(service.getByStatus(status));
        }
        return ResponseEntity.ok(service.getAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<MediaItemResponse> getById(@PathVariable Long id) {
        return ResponseEntity.ok(service.getById(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<MediaItemResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody MediaItemRequest request
    ) {
        return ResponseEntity.ok(service.update(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
}
