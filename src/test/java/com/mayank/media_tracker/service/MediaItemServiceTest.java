package com.mayank.media_tracker.service;

import com.mayank.media_tracker.dto.MediaItemRequest;
import com.mayank.media_tracker.entity.MediaItem;
import com.mayank.media_tracker.entity.MediaType;
import com.mayank.media_tracker.entity.WatchStatus;
import com.mayank.media_tracker.exception.ResourceNotFoundException;
import com.mayank.media_tracker.repository.MediaItemRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MediaItemServiceTest {

    @Mock
    private MediaItemRepository repository;

    @InjectMocks
    private MediaItemService service;

    @Test
    void getByIdThrowsWhenNotFound() {
        when(repository.findById(99L)).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class, () -> service.getById(99L));

    }


    @Test
    void getByIdReturnsWhenFound() {
        MediaItem fakeMediaItem = new MediaItem();
        fakeMediaItem.setId(9L);
        fakeMediaItem.setTitle("One Piece");
        when(repository.findById(9L)).thenReturn(Optional.of(fakeMediaItem));

        var result = service.getById(9L);

        assertEquals("One Piece", result.title());
    }

    @Test
    void deleteRemoveItemsWhenFound() {
        when(repository.existsById(1L)).thenReturn(true);
        service.delete(1L);
        verify(repository).deleteById(1L);

    }

    @Test
    void deleteThrowsItemsWhenNotFound() {
        when(repository.existsById(1L)).thenReturn(false);

        assertThrows(ResourceNotFoundException.class, () -> service.delete(1L));
        verify(repository, never()).deleteById(1L);


    }

    @Test
    void createMediaItem() {
        MediaItemRequest request = new MediaItemRequest(
                "One Piece", MediaType.ANIME, WatchStatus.IN_PROGRESS,
                100, 1100, 9, null, "Peak"
        );

        MediaItem fakeMediaItem = new MediaItem();
        fakeMediaItem.setId(1L);
        fakeMediaItem.setTitle("One Piece");

        when(repository.save(any(MediaItem.class))).thenReturn(fakeMediaItem);

        var result = service.create(request);

        assertEquals("One Piece", result.title());
        verify(repository).save(any(MediaItem.class));
    }

    @Test
    void updateUpdatesItemWhenFound() {
        MediaItemRequest existingItem = new MediaItemRequest(
                "Solo Leveling", MediaType.MANHWA, WatchStatus.IN_PROGRESS,
                399, 400, 6, null, "Good"
        );

        MediaItem existingItemWhenFound = new MediaItem();
        existingItemWhenFound.setId(10L);
        existingItemWhenFound.setTitle("Old Title");

        when(repository.findById(10L)).thenReturn(Optional.of(existingItemWhenFound));
        when(repository.save(any(MediaItem.class))).thenReturn(existingItemWhenFound);

        var result = service.update(10L, existingItem);
        assertEquals("Solo Leveling", result.title());

        verify(repository).save(any(MediaItem.class));
    }

    @Test
    void updateThrowsWhenNotFound() throws Exception {
        MediaItemRequest existingItem = new MediaItemRequest(
                "Solo Leveling Ragnarok", MediaType.MANHWA, WatchStatus.IN_PROGRESS,
                399, 400, 6, null, "Good"
        );


        when(repository.findById(10L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.update(10L, existingItem));
        verify(repository, never()).save(any(MediaItem.class));

    }

}
