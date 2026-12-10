package com.mayank.media_tracker.controller;

import com.mayank.media_tracker.dto.ExternalSearchResult;
import com.mayank.media_tracker.entity.MediaType;
import com.mayank.media_tracker.service.KitsuService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/external")
public class ExternalSearchController {

    private final KitsuService kitsuService;

    public ExternalSearchController(KitsuService kitsuService){
        this.kitsuService = kitsuService;
    }

    @GetMapping("/search")
    public ResponseEntity<List<ExternalSearchResult>> search
            (@RequestParam String query,
             @RequestParam(defaultValue = "ANIME") MediaType type
            )
        {
        return ResponseEntity.ok(kitsuService.search(query, type));
        }
}
