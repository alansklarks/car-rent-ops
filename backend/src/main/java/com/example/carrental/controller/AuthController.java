package com.example.carrental.controller;
import com.example.carrental.dto.AuthDtos.*;
import com.example.carrental.security.CurrentUser;
import com.example.carrental.service.UserService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final UserService users;
    public AuthController(UserService users){this.users=users;}

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest req){ return users.login(req); }

    @GetMapping("/me")
    public Map<String,Object> me(){
        var p=CurrentUser.principal();
        return Map.of("id",p.userId(),"username",p.username(),"role",p.role());
    }

    @PostMapping("/change-password")
    public Map<String,String> changePassword(@Valid @RequestBody ChangePasswordRequest req){
        users.changePassword(CurrentUser.principal().userId(), req);
        return Map.of("message","Password changed");
    }

    @GetMapping("/users")
    @PreAuthorize("hasRole('ADMINISTRATOR')")
    public List<UserDto> listUsers(){ return users.list(); }

    @PostMapping("/users")
    @PreAuthorize("hasRole('ADMINISTRATOR')")
    public UserDto createUser(@Valid @RequestBody CreateUserRequest req){ return users.create(req); }

    @PutMapping("/users/{id}")
    @PreAuthorize("hasRole('ADMINISTRATOR')")
    public UserDto updateUser(@PathVariable Long id, @Valid @RequestBody UpdateUserRequest req){ return users.update(id,req); }

    @PostMapping("/users/{id}/reset-password")
    @PreAuthorize("hasRole('ADMINISTRATOR')")
    public Map<String,String> resetPassword(@PathVariable Long id, @RequestBody Map<String,String> body){
        String pw=body.get("newPassword");
        if(pw==null||pw.length()<8) throw new com.example.carrental.exception.ApiException("BAD_REQUEST","newPassword must be at least 8 characters");
        users.resetPassword(id,pw); return Map.of("message","Password reset");
    }

    @DeleteMapping("/users/{id}")
    @PreAuthorize("hasRole('ADMINISTRATOR')")
    public Map<String,String> deleteUser(@PathVariable Long id){ users.delete(id); return Map.of("message","User deleted"); }
}
