# parallel-task-runner 🚀<!-- omit from toc -->

This package is a simple and flexible parallel task queue for promise-based jobs, written in TypeScript. It allows you to control the concurrency of your asynchronous tasks, add delays between task executions, and automatically retry failed tasks. It's lightweight and has zero dependencies 🙌.

## Key Features<!-- omit from toc -->

- **Concurrency Control:** Limit the number of tasks that run in parallel.
- **Task Prioritization:** Add tasks to the front or back of the queue.
- **Delayed Execution:** Introduce a delay between the start of each task.
- **Automatic Retries:** Automatically retry tasks that fail.
- **Promise-based:** Works with promise-returning functions.
- **Event-friendly:** Emits events for `idle` and `error` states.

## Table of Contents<!-- omit from toc -->

1. [Installation](#installation)
2. [Usage](#usage)
	1. [Error Handling](#error-handling)
3. [API](#api)
	1. [`new TaskQueue(config)`](#new-taskqueueconfig)
	2. [`queue.push(...tasks)`](#queuepushtasks)
	3. [`queue.unshift(...tasks)`](#queueunshifttasks)
	4. [`queue.clear()`](#queueclear)
	5. [`queue.waitForIdle()`](#queuewaitforidle)
	6. [Events](#events)
		1. [`idle` event](#idle-event)
		2. [`error` event](#error-event)
4. [License](#license)

## Installation

```bash
npm install parallel-task-runner
```

## Usage

First, import and create a new `TaskQueue` instance with your desired configuration.

```javascript
import TaskQueue from 'parallel-task-runner';

const queue = new TaskQueue({
	concurrency: 2, // Run a maximum of 2 tasks at once
	delay: 1000, // Wait 1 second between each task
});
```

Then, add tasks to the queue using `push()` or `unshift()`. A task can be a function, an async function, or function that returns a promise.

```javascript
queue.push(
	async () => await setTimeout(1000), // Task 1
	() => console.log('Task 2'), // Task 2
	() => new Promise((resolve) => setTimeout(resolve, 500)), // Task 3
);
```

You can listen for events to know when the queue is idle or when a task has failed.

```javascript
queue.on('idle', () => {
	console.log('All tasks finished!');
});

queue.on('error', (error, job) => {
	console.error(`Job failed:`, job.task, error);
});
```

### Error Handling

The queue can automatically retry failed tasks.

```javascript
const queue = new TaskQueue({
	retryCount: 2, // Retry failed tasks 2 times
	retryDelay: 500, // Wait 500ms before retrying
});

queue.push(() => {
	return new Promise((resolve, reject) => {
		if (Math.random() > 0.5) {
			resolve();
		} else {
			reject(new Error('Task failed!'));
		}
	});
});
```

## API

### `new TaskQueue(config)`

Creates a new task queue.

**Configuration:**

- `concurrency` (optional, default: `Infinity`)
    - The maximum number of tasks to run at once.
- `delay` (optional, default: `0`)
    - The minimum delay, in ms, between each task start.
- `retryCount` (optional, default: `3`)
    - The maximum number of times to retry a failed task before reporting an error. Set to `0` to disable.
- `retryDelay` (optional, default: `0`)
    - The time, in ms, to delay a retry attempt. The total delay will be at least `retryDelay + delay`.

### `queue.push(...tasks)`

Appends new tasks to the end of the queue.

- `tasks`: New tasks to run. A task is a function that returns a promise or `void`.

### `queue.unshift(...tasks)`

Inserts new tasks at the front of the queue.

- `tasks`: New tasks to run. A task is a function that returns a promise or `void`.

### `queue.clear()`

Clears the queue, removing all pending (unstarted) tasks. Does not stop any tasks that have already started.

### `queue.waitForIdle()`

Returns a promise that resolves once the queue is idle.

### Events

- `idle`: Emitted when the queue is idle (no active or pending tasks).
- `error`: Emitted when a task fails after all retry attempts.

#### `idle` event

The `idle` event is emitted when there are no tasks currently running. The event passes an object with a `pendingTasks` property, which indicates the number of tasks still in the queue. This may not be zero, for example, when there are queued tasks that are being delayed.

```javascript
queue.on('idle', ({ pendingTasks }) => {
	console.log(`The queue is now idle. Pending tasks: ${pendingTasks}`);
});

// This will resolve after all tasks have been processed and the queue is idle.
await queue.waitForIdle();
console.log('All tasks have been completed.');
```

#### `error` event

The `error` event is emitted when a task fails after all retry attempts have been exhausted. The event provides the `error` thrown by the task and a `job` object containing metadata about the failed task.

The `job` object has the following properties:

- `task`: The original task function that failed.
- `retriesLeft`: The number of retries remaining for this task (will always be `0`).
- `delayUntil`: The timestamp when the last retry was scheduled.

```javascript
queue.on('error', (error, job) => {
	console.error(`Task failed after all retries:`, error);
	console.log('Failed job info:', job);
});

// Example of a task that will always fail
queue.push(() => {
	throw new Error('This task was destined to fail!');
});
```

## License

This project is licensed under the [MIT License](LICENSE).
