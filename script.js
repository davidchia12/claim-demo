const STORAGE_KEY = "simple-tasks";

const form = document.getElementById("task-form");
const input = document.getElementById("task-input");
const list = document.getElementById("task-list");
const emptyMessage = document.getElementById("empty-message");

let tasks = loadTasks();
renderTasks();

form.addEventListener("submit", function (event) {
  event.preventDefault();

  const text = input.value.trim();
  if (text === "") {
    return;
  }

  tasks.push({
    id: Date.now(),
    text: text,
    done: false,
  });

  input.value = "";
  saveTasks();
  renderTasks();
});

function renderTasks() {
  list.innerHTML = "";

  emptyMessage.style.display = tasks.length === 0 ? "block" : "none";

  tasks.forEach(function (task) {
    const item = document.createElement("li");
    item.className = "task-item" + (task.done ? " done" : "");

    const label = document.createElement("label");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.done;
    checkbox.addEventListener("change", function () {
      task.done = checkbox.checked;
      saveTasks();
      renderTasks();
    });

    const text = document.createElement("span");
    text.textContent = task.text;

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "מחק";
    deleteButton.addEventListener("click", function () {
      tasks = tasks.filter(function (current) {
        return current.id !== task.id;
      });
      saveTasks();
      renderTasks();
    });

    label.appendChild(checkbox);
    label.appendChild(text);
    item.appendChild(label);
    item.appendChild(deleteButton);
    list.appendChild(item);
  });
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function loadTasks() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) {
    return [];
  }

  try {
    return JSON.parse(saved);
  } catch (error) {
    return [];
  }
}
