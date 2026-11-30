package com.aischolartwin.exception;

public class DisabledAccountException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public DisabledAccountException(String message) {
        super(message);
    }
}

