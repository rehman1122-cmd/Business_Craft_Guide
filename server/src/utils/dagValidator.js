/**
 * Validates that a collection of tasks with prerequisites forms a Directed Acyclic Graph (DAG)
 * Returns true if a cycle is detected, false otherwise.
 */
export function detectCycleInTasks(tasks) {
  const graph = new Map()

  // Build adjacency list: task -> prerequisites
  for (const task of tasks) {
    const prereqs = Array.isArray(task.prerequisites) ? task.prerequisites : []
    graph.set(task.taskId, prereqs)
  }

  const visited = new Set()
  const inStack = new Set()

  function dfs(node) {
    visited.add(node)
    inStack.add(node)

    const neighbors = graph.get(node) || []
    for (const neighbor of neighbors) {
      if (!visited.has(neighbor)) {
        if (dfs(neighbor)) return true
      } else if (inStack.has(neighbor)) {
        return true // Found cycle
      }
    }

    inStack.delete(node)
    return false
  }

  for (const taskId of graph.keys()) {
    if (!visited.has(taskId)) {
      if (dfs(taskId)) return true
    }
  }

  return false
}
