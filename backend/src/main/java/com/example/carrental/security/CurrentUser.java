package com.example.carrental.security;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
public final class CurrentUser {
    private CurrentUser(){}
    public static String username() {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        return a == null ? "system" : String.valueOf(a.getName());
    }
    public static JwtService.Principal principal() {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (a != null && a.getDetails() instanceof JwtService.Principal p) return p;
        return new JwtService.Principal(0, username(), "EMPLOYEE");
    }
}
