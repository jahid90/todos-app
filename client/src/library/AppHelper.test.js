import Emitter from './Emitter';
import { Events, Commands } from './Events';
import AppHelper from './AppHelper';
import api from '../services/todos';

jest.mock('../services/todos', () => ({
  all: jest.fn(),
  completed: jest.fn(),
  incomplete: jest.fn(),
  add: jest.fn(),
  delete: jest.fn(),
  toggle: jest.fn(),
}));

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('Emitter and AppHelper', () => {
  const attached = [];

  const listen = (event, fn) => {
    Emitter.on(event, fn);
    attached.push([event, fn]);
  };

  beforeAll(() => {
    new AppHelper();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    while (attached.length) {
      const [event, fn] = attached.pop();
      Emitter.off(event, fn);
    }
  });

  test('Emitter supports on, once, off and is frozen', () => {
    expect(Object.isFrozen(Emitter)).toBe(true);
    const onSpy = jest.fn();
    const onceSpy = jest.fn();

    Emitter.on('custom-test', onSpy);
    Emitter.once('custom-test', onceSpy);
    Emitter.emit('custom-test', 'first');
    Emitter.off('custom-test', onSpy);
    Emitter.emit('custom-test', 'second');

    expect(onSpy).toHaveBeenCalledTimes(1);
    expect(onSpy).toHaveBeenCalledWith('first');
    expect(onceSpy).toHaveBeenCalledTimes(1);
  });

  test('AppHelper dispatches CRUD and filter commands to api and emits events', async () => {
    const todos = [{ id: '1', text: 'Task 1', completed: false }];
    api.all.mockResolvedValueOnce(todos);
    api.completed.mockResolvedValueOnce([]);
    api.incomplete.mockResolvedValueOnce(todos);
    api.add.mockResolvedValueOnce();
    api.toggle.mockResolvedValueOnce();
    api.delete.mockResolvedValueOnce();

    const updated = jest.fn();
    const added = jest.fn();
    const toggled = jest.fn();
    const deleted = jest.fn();
    listen(Events.TODOS_UPDATED, updated);
    listen(Events.TODO_ADDED, added);
    listen(Events.TODO_TOGGLED, toggled);
    listen(Events.TODO_DELETED, deleted);

    Emitter.emit(Commands.FETCH);
    Emitter.emit(Commands.FILTER_COMPLETED);
    Emitter.emit(Commands.FILTER_INCOMPLETE);
    Emitter.emit(Commands.ADD_TODO, 'New task');
    Emitter.emit(Commands.TOGGLE_TODO, '1');
    Emitter.emit(Commands.DELETE_TODO, '1');
    await flushPromises();

    expect(updated).toHaveBeenCalledTimes(3);
    expect(added).toHaveBeenCalledWith(expect.objectContaining({ text: 'New task', completed: false }));
    expect(toggled).toHaveBeenCalledWith('1');
    expect(deleted).toHaveBeenCalledWith('1');
  });

  test('AppHelper catches and logs api errors without emitting', async () => {
    const errSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const updated = jest.fn();
    listen(Events.TODOS_UPDATED, updated);
    api.all.mockRejectedValueOnce(new Error('network down'));

    Emitter.emit(Commands.FETCH);
    await flushPromises();

    expect(errSpy).toHaveBeenCalled();
    expect(updated).not.toHaveBeenCalled();
    errSpy.mockRestore();
  });
});
