package com.example.carrental.service;
import com.example.carrental.dto.AuthDtos.*;
import com.example.carrental.entity.User;
import com.example.carrental.exception.ApiException;
import com.example.carrental.repository.UserRepository;
import com.example.carrental.security.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class UserService {
    private final UserRepository repo;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final AuditService audit;
    public UserService(UserRepository repo, PasswordEncoder encoder, JwtService jwt, AuditService audit){
        this.repo=repo; this.encoder=encoder; this.jwt=jwt; this.audit=audit;
    }

    @Transactional
    public LoginResponse login(LoginRequest req){
        User u=repo.findByUsernameIgnoreCase(req.username()).orElseThrow(()->new ApiException("UNAUTHORIZED","Invalid username or password"));
        if(!u.enabled) throw new ApiException("FORBIDDEN","Account is disabled");
        if(!encoder.matches(req.password(), u.passwordHash)) throw new ApiException("UNAUTHORIZED","Invalid username or password");
        u.lastLoginAt=LocalDateTime.now(); repo.save(u);
        audit.log("LOGIN","User",u.id,u.username);
        return new LoginResponse(jwt.issue(u), toDto(u));
    }

    public List<UserDto> list(){ return repo.findAll().stream().map(this::toDto).toList(); }

    @Transactional
    public UserDto create(CreateUserRequest r){
        if(repo.existsByUsernameIgnoreCase(r.username())) throw ApiException.conflict("Username already exists: "+r.username());
        User u=new User(); u.username=r.username(); u.passwordHash=encoder.encode(r.password());
        u.displayName=r.displayName(); u.email=r.email(); u.role=r.role(); u.enabled=true; repo.save(u);
        audit.log("CREATE","User",u.id,u.username); return toDto(u);
    }

    @Transactional
    public UserDto update(Long id, UpdateUserRequest r){
        User u=require(id);
        if(r.displayName()!=null) u.displayName=r.displayName();
        if(r.email()!=null) u.email=r.email();
        if(r.role()!=null) u.role=r.role();
        if(r.enabled()!=null) u.enabled=r.enabled();
        repo.save(u); audit.log("UPDATE","User",id,u.username); return toDto(u);
    }

    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest r){
        User u=require(userId);
        if(!encoder.matches(r.currentPassword(), u.passwordHash)) throw ApiException.badRequest("Current password is incorrect");
        u.passwordHash=encoder.encode(r.newPassword()); repo.save(u);
        audit.log("CHANGE_PASSWORD","User",userId,u.username);
    }

    @Transactional
    public void resetPassword(Long id, String newPassword){
        User u=require(id); u.passwordHash=encoder.encode(newPassword); repo.save(u);
        audit.log("RESET_PASSWORD","User",id,u.username);
    }

    @Transactional
    public void delete(Long id){
        User u=require(id);
        if(u.username.equalsIgnoreCase(CurrentUser.username())) throw ApiException.badRequest("You cannot delete your own account");
        repo.delete(u); audit.log("DELETE","User",id,u.username);
    }

    public User require(Long id){ return repo.findById(id).orElseThrow(()->ApiException.notFound("User",id)); }
    public UserDto toDto(User u){ return new UserDto(u.id,u.username,u.displayName,u.email,u.role,u.enabled,u.lastLoginAt,u.createdAt); }
}
