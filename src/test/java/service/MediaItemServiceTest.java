package service;

import com.mayank.media_tracker.entity.MediaItem;
import com.mayank.media_tracker.exception.ResourceNotFoundException;
import com.mayank.media_tracker.repository.MediaItemRepository;
import com.mayank.media_tracker.service.MediaItemService;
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
        assertThrows(ResourceNotFoundException.class, () -> service.getById(99l));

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
        verify(repository,never()).deleteById(1L);


    }
}