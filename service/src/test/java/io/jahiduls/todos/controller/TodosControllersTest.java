package io.jahiduls.todos.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.jahiduls.todos.commands.Command;
import io.jahiduls.todos.commands.CommandFactory;
import io.jahiduls.todos.dao.Todo;
import io.jahiduls.todos.processors.CommandBus;
import io.jahiduls.todos.processors.CommandProcessor;
import io.jahiduls.todos.processors.QueryProcessor;
import io.jahiduls.todos.queries.GetAllTodosQuery;
import io.jahiduls.todos.queries.GetFilteredTodosQuery;
import io.jahiduls.todos.queries.GetOneTodoQuery;
import io.jahiduls.todos.queries.QueryFactory;
import io.jahiduls.todos.queries.QueryResult;
import io.jahiduls.todos.validators.TodoValidator;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class TodosControllersTest {

    private MockMvc mockMvc;
    private QueryProcessor queryProcessor;
    private CommandProcessor commandProcessor;

    @BeforeEach
    void setUp() {
        queryProcessor = mock(QueryProcessor.class);
        commandProcessor = mock(CommandProcessor.class);
        QueryFactory queryFactory = new QueryFactory();
        CommandFactory commandFactory = new CommandFactory();
        CommandBus commandBus = new CommandBus(commandProcessor);
        mockMvc = MockMvcBuilders.standaloneSetup(
                new TodosQueryController(queryProcessor, queryFactory),
                new TodosCommandController(commandBus, commandFactory, new TodoValidator())
        ).build();
    }

    @Test
    void getAllAndFilteredTodos() throws Exception {
        QueryResult<List<Todo>, String> result = new QueryResult<>();
        result.data = List.of(new Todo("1", "Test", true));
        when(queryProcessor.process(any(GetAllTodosQuery.class))).thenReturn(result);
        when(queryProcessor.process(any(GetFilteredTodosQuery.class))).thenReturn(result);

        mockMvc.perform(get("/todos"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value("1"))
                .andExpect(jsonPath("$[0].completed").value(true));

        mockMvc.perform(get("/todos").param("completed", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].text").value("Test"));
    }

    @Test
    void getOneTodoFoundAndNotFound() throws Exception {
        QueryResult<Optional<Todo>, String> found = new QueryResult<>();
        found.data = Optional.of(new Todo("1", "Test", false));
        QueryResult<Optional<Todo>, String> missing = new QueryResult<>();
        missing.data = Optional.empty();
        when(queryProcessor.process(any(GetOneTodoQuery.class))).thenReturn(found, missing);

        mockMvc.perform(get("/todo/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("1"));

        mockMvc.perform(get("/todo/99"))
                .andExpect(status().isNotFound());
    }

    @Test
    void commandEndpointsEmitCommandsAndValidate() throws Exception {
        String valid = "{\"id\":\"1\",\"text\":\"Test\",\"completed\":false}";
        mockMvc.perform(post("/todos").contentType(MediaType.APPLICATION_JSON).content(valid))
                .andExpect(status().isCreated());
        mockMvc.perform(put("/todo/update").contentType(MediaType.APPLICATION_JSON).content(valid))
                .andExpect(status().isOk());
        mockMvc.perform(delete("/todo/1")).andExpect(status().isOk());
        mockMvc.perform(put("/todo/toggle/1")).andExpect(status().isOk());
        verify(commandProcessor, times(4)).process(any(Command.class));

        String invalid = "{\"id\":\"\",\"text\":\"Test\",\"completed\":false}";
        mockMvc.perform(post("/todos").contentType(MediaType.APPLICATION_JSON).content(invalid))
                .andExpect(status().isBadRequest());
    }
}
