package com.example.carrental.security;
import com.example.carrental.config.AppPaths;
import com.example.carrental.entity.User;
import org.springframework.stereotype.Component;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;

/**
 * Minimal signed bearer token (HMAC-SHA256, JWT-shaped) for the local desktop API.
 * Secret is generated once and stored in the user-data config dir with 0600 perms.
 * Tokens expire after 12 hours (session expiration, PLAN 17).
 */
@Component
public class JwtService {
    private final byte[] secret;
    private static final long TTL_SECONDS = 12 * 3600;

    public JwtService(AppPaths paths) {
        Path secretFile = paths.configDir().resolve("token-secret");
        try {
            if (Files.exists(secretFile)) {
                secret = Files.readAllBytes(secretFile);
            } else {
                byte[] s = new byte[48];
                new SecureRandom().nextBytes(s);
                secret = s;
                Files.createDirectories(secretFile.getParent());
                Files.write(secretFile, s);
                try { Files.setPosixFilePermissions(secretFile, java.util.Set.of(java.nio.file.attribute.PosixFilePermission.OWNER_READ, java.nio.file.attribute.PosixFilePermission.OWNER_WRITE)); } catch (Exception ignored) {}
            }
        } catch (IOException e) { throw new IllegalStateException("Cannot initialise token secret", e); }
    }

    public record Principal(long userId, String username, String role) {}

    public String issue(User user) {
        long exp = Instant.now().getEpochSecond() + TTL_SECONDS;
        String header = b64("{\"alg\":\"HS256\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));
        String payload = b64(("{\"sub\":\"" + user.username + "\",\"uid\":" + user.id
            + ",\"role\":\"" + user.role.name() + "\",\"exp\":" + exp + "}").getBytes(StandardCharsets.UTF_8));
        String data = header + "." + payload;
        return data + "." + sign(data);
    }

    public Principal verify(String token) {
        try {
            String[] parts = token.split("\\.");
            if (parts.length != 3) return null;
            String data = parts[0] + "." + parts[1];
            if (!java.security.MessageDigest.isEqual(sign(data).getBytes(StandardCharsets.UTF_8), parts[2].getBytes(StandardCharsets.UTF_8))) {
                // constant-time compare of signatures via MessageDigest.isEqual on bytes
                String expected = sign(data);
                if (!java.security.MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), parts[2].getBytes(StandardCharsets.UTF_8))) return null;
            }
            String payload = new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8);
            long exp = Long.parseLong(payload.replaceAll(".*\"exp\":(\\d+).*", "$1"));
            if (Instant.now().getEpochSecond() > exp) return null;
            long uid = Long.parseLong(payload.replaceAll(".*\"uid\":(\\d+).*", "$1"));
            String sub = payload.replaceAll(".*\"sub\":\"([^\"]+)\".*", "$1");
            String role = payload.replaceAll(".*\"role\":\"([^\"]+)\".*", "$1");
            return new Principal(uid, sub, role);
        } catch (Exception e) { return null; }
    }

    private String sign(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            return b64(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) { throw new IllegalStateException(e); }
    }
    private static String b64(byte[] b) { return Base64.getUrlEncoder().withoutPadding().encodeToString(b); }
}
