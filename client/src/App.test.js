import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react';
import App from './App';
import AddTodo from './components/AddTodo';
import FilterTodos from './components/FilterTodos';
import Todo from './components/Todo';
import Emitter from './library/Emitter';
import { Commands } from './library/Events';
import api from './services/todos';

jest.mock('./services/todos', () => ({
  all: jest.fn(),
  completed: jest.fn(),
  incomplete: jest.fn(),
  add: jest.fn(),
  delete: jest.fn(),
  toggle: jest.fn(),
}));

describe('Todo client components and App integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('AddTodo ignores blank input and emits ADD_TODO for non-empty text', () => {
    const addSpy = jest.fn();
    Emitter.on(Commands.ADD_TODO, addSpy);

    const { getByPlaceholderText, getByRole } = render(<AddTodo />);
    const input = getByPlaceholderText('Todo text');
    const button = getByRole('button', { name: /add todo/i });

    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.click(button);
    expect(addSpy).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: 'Walk the dog' } });
    fireEvent.click(button);
    expect(addSpy).toHaveBeenCalledWith('Walk the dog');
    expect(input.value).toBe('');

    Emitter.off(Commands.ADD_TODO, addSpy);
  });

  test('FilterTodos emits filter commands on selection change', () => {
    const completedSpy = jest.fn();
    const incompleteSpy = jest.fn();
    const allSpy = jest.fn();
    Emitter.on(Commands.FILTER_COMPLETED, completedSpy);
    Emitter.on(Commands.FILTER_INCOMPLETE, incompleteSpy);
    Emitter.on(Commands.FILTER_ALL, allSpy);

    const { getByLabelText } = render(<FilterTodos />);
    fireEvent.click(getByLabelText('completed todos'));
    fireEvent.click(getByLabelText('incomplete todos'));
    fireEvent.click(getByLabelText('incomplete todos'));

    expect(completedSpy).toHaveBeenCalledTimes(1);
    expect(incompleteSpy).toHaveBeenCalledTimes(1);
    expect(allSpy).toHaveBeenCalledTimes(1);

    Emitter.off(Commands.FILTER_COMPLETED, completedSpy);
    Emitter.off(Commands.FILTER_INCOMPLETE, incompleteSpy);
    Emitter.off(Commands.FILTER_ALL, allSpy);
  });

  test('Todo emits toggle and delete commands with todo id', () => {
    const toggleSpy = jest.fn();
    const deleteSpy = jest.fn();
    Emitter.on(Commands.TOGGLE_TODO, toggleSpy);
    Emitter.on(Commands.DELETE_TODO, deleteSpy);

    const { getByLabelText } = render(
      <Todo todo={{ id: 't-1', text: 'Ship tests', completed: false }} />
    );
    fireEvent.click(getByLabelText('mark completed').querySelector('svg'));
    fireEvent.click(getByLabelText('delete').querySelector('svg'));

    expect(toggleSpy).toHaveBeenCalledWith('t-1');
    expect(deleteSpy).toHaveBeenCalledWith('t-1');

    Emitter.off(Commands.TOGGLE_TODO, toggleSpy);
    Emitter.off(Commands.DELETE_TODO, deleteSpy);
  });

  test('App fetches, adds, toggles, filters, and deletes todos', async () => {
    api.all.mockResolvedValueOnce([{ id: '1', text: 'Existing todo', completed: false }]);
    api.add.mockResolvedValueOnce();
    api.toggle.mockResolvedValueOnce();
    api.completed.mockResolvedValueOnce([{ id: '1', text: 'Existing todo', completed: true }]);
    api.delete.mockResolvedValueOnce();

    const { getByText, queryByText, getByPlaceholderText, getByRole, getByLabelText } = render(<App />);
    expect(getByText(/All Todos/i)).toBeInTheDocument();
    await waitFor(() => expect(getByText('Existing todo')).toBeInTheDocument());

    fireEvent.change(getByPlaceholderText('Todo text'), { target: { value: 'Second todo' } });
    fireEvent.click(getByRole('button', { name: /add todo/i }));
    await waitFor(() => expect(getByText('Second todo')).toBeInTheDocument());

    fireEvent.click(getByLabelText('completed todos'));
    await waitFor(() => expect(queryByText('Second todo')).not.toBeInTheDocument());

    fireEvent.click(getByLabelText('mark incomplete').querySelector('svg'));
    await waitFor(() => expect(getByLabelText('mark completed')).toBeInTheDocument());

    fireEvent.click(getByLabelText('delete').querySelector('svg'));
    await waitFor(() => expect(queryByText('Existing todo')).not.toBeInTheDocument());
  });
});
