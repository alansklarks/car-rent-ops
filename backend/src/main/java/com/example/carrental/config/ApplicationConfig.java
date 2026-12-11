package com.example.carrental.config;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Lazy;
import org.springframework.scheduling.annotation.EnableScheduling;

@Configuration
@EnableScheduling
public class ApplicationConfig {

    @Bean
    @Lazy(false)
    public AppPaths appPaths() { return AppPaths.resolve(); }

    @Bean
    public OpenAPI openAPI() {
        return new OpenAPI().info(new Info()
            .title("Car Rental Desktop API")
            .description("Local REST API served by the embedded Spring Boot backend on 127.0.0.1")
            .version("1.0.0"));
    }
}
