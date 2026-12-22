package io.jahiduls.todos.validators;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

import io.jahiduls.todos.exceptions.ClientException;
import io.jahiduls.todos.resources.TodoResource;
import org.junit.jupiter.api.Test;

class TodoValidatorTest {

    private final TodoValidator validator = new TodoValidator();

    @Test
    void validateAcceptsValidResource() {
        TodoResource resource = new TodoResource("1", "Buy milk", false);
        assertDoesNotThrow(() -> validator.validate(resource));
    }

    @Test
    void validateRejectsEmptyId() {
        TodoResource resource = new TodoResource("", "Buy milk", false);
        assertThrows(ClientException.class, () -> validator.validate(resource));
    }

    @Test
    void validateRejectsEmptyText() {
        TodoResource resource = new TodoResource("1", "", false);
        assertThrows(ClientException.class, () -> validator.validate(resource));
    }
}
