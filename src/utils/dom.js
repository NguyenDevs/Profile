export function all(selector, root = document) {
  return Array.from(root.querySelectorAll(selector))
}
