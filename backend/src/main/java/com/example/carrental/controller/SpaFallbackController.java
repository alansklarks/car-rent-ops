package com.example.carrental.controller;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.*;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.*;

/**
 * SPA fallback: non-API GET routes without a file extension serve index.html
 * (React Router in the WebView). Static assets are served by WebConfig resource handler.
 */
@Controller
public class SpaFallbackController {

    @GetMapping(value={"/","/{path:^(?!api|actuator).*$}"}, produces=MediaType.TEXT_HTML_VALUE)
    @ResponseBody
    public ResponseEntity<ClassPathResource> spa(@PathVariable(required=false) String path) throws Exception {
        String p=path==null?"":path;
        if(p.contains(".")) {
            // Let resource handler deal with files; return 404 body here if missing extension files are requested via this path
            return ResponseEntity.notFound().build();
        }
        ClassPathResource index=new ClassPathResource("static/index.html");
        if(!index.exists()) return ResponseEntity.status(HttpStatus.NOT_FOUND).contentType(MediaType.TEXT_HTML)
            .body(null);
        return ResponseEntity.ok().contentType(MediaType.TEXT_HTML).body(index);
    }
}
