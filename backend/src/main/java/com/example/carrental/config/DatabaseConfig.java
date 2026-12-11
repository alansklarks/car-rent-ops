package com.example.carrental.config;
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;
import javax.sql.DataSource;
import java.io.IOException;
import java.nio.file.Files;

/**
 * SQLite wiring: single-connection pool (SQLite is single-writer), foreign keys ON,
 * WAL journal, busy timeout. URL query params are honoured by sqlite-jdbc.
 */
@Configuration
public class DatabaseConfig {

    @Bean
    @Primary
    public DataSource dataSource(AppPaths paths) throws IOException {
        if (paths.databaseFile().getParent() != null) Files.createDirectories(paths.databaseFile().getParent());
        String url = "jdbc:sqlite:" + paths.databaseFile().toAbsolutePath()
            + "?foreign_keys=true&busy_timeout=5000&journal_mode=WAL&synchronous=NORMAL";
        HikariConfig cfg = new HikariConfig();
        cfg.setJdbcUrl(url);
        cfg.setDriverClassName("org.sqlite.JDBC");
        cfg.setMaximumPoolSize(1);
        cfg.setConnectionInitSql("PRAGMA foreign_keys = ON");
        cfg.setPoolName("car-rental-sqlite");
        return new HikariDataSource(cfg);
    }

    @Bean
    public JdbcTemplate jdbcTemplate(DataSource ds) { return new JdbcTemplate(ds); }
}
