type Task<T, R> = {
  id: string;
  data: T;
  resolve: (result: R) => void;
  reject: (error: Error) => void;
};

export class WorkerPool<T, R> {
  private workers: Worker[] = [];
  private taskQueue: Task<T, R>[] = [];
  private activeWorkers: number = 0;
  private maxWorkers: number;
  private createWorker: () => Worker;

  constructor(createWorker: () => Worker, maxWorkers: number = navigator.hardwareConcurrency || 4) {
    this.createWorker = createWorker;
    this.maxWorkers = maxWorkers;
  }

  public enqueue(id: string, data: T): Promise<R> {
    return new Promise((resolve, reject) => {
      this.taskQueue.push({ id, data, resolve, reject });
      this.processQueue();
    });
  }

  private processQueue() {
    if (this.taskQueue.length === 0 || this.activeWorkers >= this.maxWorkers) {
      return;
    }

    const task = this.taskQueue.shift();
    if (!task) return;

    this.activeWorkers++;
    let worker: Worker;

    if (this.workers.length > 0) {
      worker = this.workers.pop()!;
    } else {
      worker = this.createWorker();
    }

    const onMessage = (e: MessageEvent) => {
      cleanup();
      if (e.data.error) {
        task.reject(new Error(e.data.error));
      } else {
        task.resolve(e.data);
      }
      this.releaseWorker(worker);
    };

    const onError = (e: ErrorEvent) => {
      cleanup();
      task.reject(new Error(e.message));
      this.releaseWorker(worker);
    };

    const cleanup = () => {
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
    };

    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onError);

    worker.postMessage({ id: task.id, ...task.data });
  }

  private releaseWorker(worker: Worker) {
    this.workers.push(worker);
    this.activeWorkers--;
    this.processQueue();
  }

  public terminate() {
    this.workers.forEach(w => w.terminate());
    this.workers = [];
    this.taskQueue = [];
    this.activeWorkers = 0;
  }
}
