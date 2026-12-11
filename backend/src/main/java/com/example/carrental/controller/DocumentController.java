package com.example.carrental.controller;
import com.example.carrental.service.DocumentService;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.nio.file.Path;

@RestController
@RequestMapping("/api/documents")
public class DocumentController {
    private final DocumentService documents;
    public DocumentController(DocumentService documents){this.documents=documents;}

    @GetMapping("/{kind}/{id}")
    @PreAuthorize("hasAnyRole('ADMINISTRATOR','MANAGER','EMPLOYEE')")
    public ResponseEntity<FileSystemResource> download(@PathVariable String kind, @PathVariable Long id){
        Path p=documents.resolveById(kind,id);
        String filename=p.getFileName().toString();
        MediaType type=MediaType.APPLICATION_OCTET_STREAM;
        String lower=filename.toLowerCase(java.util.Locale.ROOT);
        if(lower.endsWith(".pdf")) type=MediaType.APPLICATION_PDF;
        else if(lower.endsWith(".png")) type=MediaType.IMAGE_PNG;
        else if(lower.endsWith(".jpg")||lower.endsWith(".jpeg")) type=MediaType.IMAGE_JPEG;
        else if(lower.endsWith(".webp")) type=MediaType.parseMediaType("image/webp");
        return ResponseEntity.ok().contentType(type)
            .header(HttpHeaders.CONTENT_DISPOSITION,"inline; filename=\""+filename.replace("\"","")+"\"")
            .body(new FileSystemResource(p));
    }
}
