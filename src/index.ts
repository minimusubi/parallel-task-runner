import EventEmitter from 'node:events';

export type Runnable = () => Promise<void> | void;

export type JobInfo = {
	task: Runnable;
	delayUntil: number | null;
	retriesLeft: number;
};

export type IdleEventDetail = {
	pendingTasks: number;
};

export type TaskQueueConfig = {
	/**
	 * The maximum number of tasks to run at once.
	 *
	 * Default: Infinity
	 */
	concurrency?: number;
	/**
	 * The minimum delay, in ms, between each task start.
	 *
	 * Default: 0
	 */
	delay?: number;
	/**
	 * The maximum number of times to retry a failed task before reporting an
	 * error. Set to `0` to disable.
	 *
	 * Default: 0
	 */
	retryCount?: number;
	/**
	 * The time, in ms, to delay a retry attempt. The total delay will be at
	 * least `retryDelay + delay`.
	 *
	 * Default: 0
	 */
	retryDelay?: number;
};

export default class TaskQueue extends EventEmitter<{
	idle: [detail: IdleEventDetail];
	empty: [];
	error: [error: unknown, info: JobInfo];
}> {
	#config: Required<TaskQueueConfig>;
	#activeWorkers = 0;
	#lastStarted = 0;
	#queue: JobInfo[] = [];
	#startTimeout: ReturnType<typeof setTimeout> | null = null;

	constructor({
		concurrency,
		delay,
		retryCount,
		retryDelay,
	}: TaskQueueConfig = {}) {
		super();

		this.#config = {
			concurrency: concurrency ?? Infinity,
			delay: delay ?? 0,
			retryCount: retryCount ?? 3,
			retryDelay: retryDelay ?? 0,
		};
	}

	#buildJobInfo(task: Runnable): JobInfo {
		return {
			task,
			delayUntil: null,
			retriesLeft: this.#config.retryCount,
		};
	}

	/**
	 * Appends new tasks to the end of the queue.
	 * @param tasks New tasks to run
	 */
	push(...tasks: Runnable[]) {
		this.#addToQueue('push', tasks);
	}

	/**
	 * Inserts new tasks at the front of the queue.
	 * @param tasks New tasks to run
	 */
	unshift(...tasks: Runnable[]) {
		this.#addToQueue('unshift', tasks);
	}

	#addToQueue(fn: 'push' | 'unshift', tasks: Runnable[]) {
		this.#queue[fn](
			...tasks.map((task) => {
				return this.#buildJobInfo(task);
			}),
		);
		this.#scheduleWorker();
	}

	#shift() {
		const now = Date.now();
		const index = this.#queue.findIndex((info) => {
			return (info.delayUntil ?? now) <= now;
		});

		if (index === -1) {
			return undefined;
		}

		return this.#queue.splice(index, 1)[0];
	}

	/**
	 * Clears the queue, removing all pending (unstarted) tasks. Does not stop any tasks that have already started.
	 */
	clear() {
		this.#queue.length = 0;

		// Cancel any scheduled worker
		if (this.#startTimeout) {
			clearTimeout(this.#startTimeout);
			this.#startTimeout = null;
		}
	}

	/**
	 *
	 * @returns a promise that resolves once there are no currently running tasks. However, there may still be pending tasks waiting to run.
	 */
	waitForIdle() {
		return new Promise<IdleEventDetail>((resolve) => {
			if (this.#activeWorkers === 0) {
				resolve({ pendingTasks: this.#queue.length });
			} else {
				this.once('idle', () => {
					resolve({ pendingTasks: this.#queue.length });
				});
			}
		});
	}

	/**
	 *
	 * @returns a promise that resolves once there are no currently running tasks and the queue is empty.
	 */
	waitForEmpty() {
		return new Promise<void>((resolve) => {
			if (this.#activeWorkers === 0 && this.#queue.length === 0) {
				resolve();
			} else {
				this.once('empty', () => {
					resolve();
				});
			}
		});
	}

	#getTimeUntilNextJob() {
		const now = Date.now();
		let startTime = Infinity;

		for (const job of this.#queue) {
			if ((job.delayUntil ?? now) < startTime) {
				startTime = job.delayUntil ?? now;
			}
		}

		if (startTime === Infinity) {
			return null;
		}

		const cooldownExpireTime = this.#lastStarted + this.#config.delay;
		const jobReadyTime = Math.max(startTime, cooldownExpireTime);

		return Math.max(0, jobReadyTime - Date.now());
	}

	#scheduleWorker() {
		if (this.#activeWorkers >= this.#config.concurrency) {
			return;
		}

		if (this.#startTimeout !== null) {
			clearTimeout(this.#startTimeout);
		}

		const startDelay = this.#getTimeUntilNextJob();

		if (startDelay === null) {
			return;
		}

		const prepWorker = () => {
			this.#lastStarted = Date.now();
			this.#startTimeout = null;
			void this.#startWorker();
			this.#scheduleWorker();
		};

		if (startDelay > 0) {
			this.#startTimeout = setTimeout(prepWorker, startDelay);
		} else {
			prepWorker();
		}
	}

	async #startWorker() {
		if (this.#activeWorkers >= this.#config.concurrency) {
			return;
		}

		this.#activeWorkers++;
		const info = this.#shift();

		if (info === undefined) {
			return;
		}

		try {
			await info.task();
		} catch (error) {
			if (info.retriesLeft > 0) {
				this.#queue.unshift({
					...info,
					delayUntil: Date.now() + this.#config.retryDelay,
					retriesLeft: info.retriesLeft - 1,
				});
			} else {
				this.emit('error', error, info);
			}
		}

		this.#activeWorkers--;
		this.#scheduleWorker();

		if (this.#activeWorkers === 0) {
			this.emit('idle', { pendingTasks: this.#queue.length });

			if (this.#queue.length === 0) {
				this.emit('empty');
			}
		}
	}
}
