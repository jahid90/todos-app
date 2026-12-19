import axios from 'axios';
import api from './todos';

jest.mock('axios');

describe('todos service api', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('all fetches all todos from /todos', async () => {
    const items = [{ id: '1', text: 'Buy milk', completed: false }];
    axios.get.mockResolvedValueOnce({ data: items });

    await expect(api.all()).resolves.toEqual(items);
    expect(axios.get).toHaveBeenCalledWith('http://localhost:8080/todos');
  });

  test('completed and incomplete query filtered endpoints', async () => {
    axios.get.mockResolvedValueOnce({ data: [{ id: '1', completed: true }] });
    axios.get.mockResolvedValueOnce({ data: [{ id: '2', completed: false }] });

    await expect(api.completed()).resolves.toEqual([{ id: '1', completed: true }]);
    await expect(api.incomplete()).resolves.toEqual([{ id: '2', completed: false }]);

    expect(axios.get).toHaveBeenNthCalledWith(1, 'http://localhost:8080/todos?completed=true');
    expect(axios.get).toHaveBeenNthCalledWith(2, 'http://localhost:8080/todos?completed=false');
  });

  test('add, toggle, and delete call expected endpoints', async () => {
    const todo = { id: 'abc', text: 'Write tests', completed: false };
    axios.post.mockResolvedValueOnce({});
    axios.put.mockResolvedValueOnce({});
    axios.delete.mockResolvedValueOnce({});

    await api.add(todo);
    await api.toggle('abc');
    await api.delete('abc');

    expect(axios.post).toHaveBeenCalledWith('http://localhost:8080/todos', todo);
    expect(axios.put).toHaveBeenCalledWith('http://localhost:8080/todo/toggle/abc');
    expect(axios.delete).toHaveBeenCalledWith('http://localhost:8080/todo/abc');
  });

  test('throws when response contains an error field', async () => {
    axios.get.mockResolvedValueOnce({ error: 'fetch failed' });
    axios.post.mockResolvedValueOnce({ error: 'add failed' });
    axios.put.mockResolvedValueOnce({ error: 'toggle failed' });
    axios.delete.mockResolvedValueOnce({ error: 'delete failed' });

    await expect(api.all()).rejects.toThrow('fetch failed');
    await expect(api.add({ id: '1' })).rejects.toThrow('add failed');
    await expect(api.toggle('1')).rejects.toThrow('toggle failed');
    await expect(api.delete('1')).rejects.toThrow('delete failed');
  });
});
