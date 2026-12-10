export function byId(id) {
  return document.getElementById(id)
}

export function all(selector, root = document) {
  return Array.from(root.querySelectorAll(selector))
}

export function setText(element, value) {
  if (element) element.textContent = value
}
