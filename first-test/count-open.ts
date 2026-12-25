// Một việc cần làm: tên việc, và đã làm xong chưa
type Task = { title: string; done: boolean };

// Đếm số việc chưa xong (done là false) trong danh sách
export function countOpen(tasks: Task[]) {
  return tasks.filter((task) => !task.done).length;
}
