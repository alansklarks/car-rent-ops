package com.example.carrental.exception;
public class ApiException extends RuntimeException {
    public final String code;
    public ApiException(String code, String message) { super(message); this.code = code; }
    public static ApiException notFound(String what, Object id) { return new ApiException("NOT_FOUND", what + " not found: " + id); }
    public static ApiException conflict(String msg) { return new ApiException("CONFLICT", msg); }
    public static ApiException badRequest(String msg) { return new ApiException("BAD_REQUEST", msg); }
    public static ApiException forbidden(String msg) { return new ApiException("FORBIDDEN", msg); }
}
