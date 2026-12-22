package io.jahiduls.todos.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import io.jahiduls.todos.dao.Todo;
import io.jahiduls.todos.dao.TodoRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class TodoServiceTest {

    @Mock private TodoRepository repository;
    @InjectMocks private TodoService service;

    @Test
    void getOneByIdReturnsTodo() {
        Todo todo = new Todo("1", "Write tests", false);
        when(repository.findById("1")).thenReturn(Optional.of(todo));

        assertThat(service.getOneById("1")).contains(todo);
    }

    @Test
    void getAllIdsMapsRepositoryResults() {
        when(repository.findAllIds()).thenReturn(List.of(new Todo("1", "A", false), new Todo("2", "B", true)));
        when(repository.findAllCompletedIds()).thenReturn(List.of(new Todo("2", "B", true)));
        when(repository.findAllInCompleteIds()).thenReturn(List.of(new Todo("1", "A", false)));

        assertThat(service.getAllIds()).containsExactly("1", "2");
        assertThat(service.getAllCompletedIds()).containsExactly("2");
        assertThat(service.getAllInCompleteIds()).containsExactly("1");
    }

    @Test
    void saveAndDeleteDelegateToRepository() {
        Todo todo = new Todo("1", "Write tests", false);

        service.saveTodo(todo);
        service.deleteTodoById("1");

        verify(repository).save(todo);
        verify(repository).deleteById("1");
    }
}
