package com.blog.publish;

import lombok.Getter;
import org.springframework.http.HttpStatus;

/** Error from the browser editor endpoints, with the HTTP status to return. */
@Getter
public class PublishException extends RuntimeException {

    private final HttpStatus status;

    public PublishException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }
}
