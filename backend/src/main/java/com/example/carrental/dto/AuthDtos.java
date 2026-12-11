package com.example.carrental.dto;
import com.example.carrental.enums.Role;
import jakarta.validation.constraints.*;
import java.time.LocalDateTime;
public final class AuthDtos {
    private AuthDtos(){}
    public record LoginRequest(@NotBlank String username, @NotBlank String password) {}
    public record UserDto(Long id, String username, String displayName, String email, Role role, boolean enabled, LocalDateTime lastLoginAt, LocalDateTime createdAt) {}
    public record LoginResponse(String token, UserDto user) {}
    public record CreateUserRequest(@NotBlank @Size(min=3,max=50) String username,
        @NotBlank @Size(min=8,max=100) String password,
        String displayName, @Email String email, @NotNull Role role) {}
    public record UpdateUserRequest(String displayName, @Email String email, Role role, Boolean enabled) {}
    public record ChangePasswordRequest(@NotBlank String currentPassword, @NotBlank @Size(min=8) String newPassword) {}
}
