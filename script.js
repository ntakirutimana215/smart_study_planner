// Global state
let tasks = [];
let currentTaskId = null;
let currentView = 'tasks';
let currentDate = new Date();

// Initialize app
document.addEventListener('DOMContentLoaded', function() {
    loadTasks();
    updateStats();
    renderTasks();
    generateAIplan();
    setupEventListeners();
    updateCalendar();
});

function setupEventListeners() {
    document.getElementById('searchInput').addEventListener('input', filterTasks);
    document.getElementById('categoryFilter').addEventListener('change', filterTasks);
    document.getElementById('priorityFilter').addEventListener('change', filterTasks);
}

// Data persistence (using in-memory storage for compatibility)
function saveTasks() {
    // In a real environment, you could use localStorage
    // For now, we'll keep tasks in memory
    console.log('Tasks saved to memory:', tasks);
}

function loadTasks() {
    // In a real environment, you could load from localStorage
    // For now, tasks start empty unless demo data is added
    console.log('Tasks loaded from memory');
}

// Task management
function openTaskModal(taskId = null) {
    currentTaskId = taskId;
    const modal = document.getElementById('taskModal');
    const modalTitle = document.getElementById('modalTitle');
    
    if (taskId) {
        const task = tasks.find(t => t.id === taskId);
        modalTitle.textContent = 'Edit Task';
        document.getElementById('taskTitle').value = task.title;
        document.getElementById('taskDeadline').value = task.deadline;
        document.getElementById('taskPriority').value = task.priority;
        document.getElementById('taskCategory').value = task.category;
        document.getElementById('taskNotes').value = task.notes || '';
    } else {
        modalTitle.textContent = 'Add New Task';
        document.getElementById('taskForm').reset();
    }
    
    modal.style.display = 'block';
}

function closeTaskModal() {
    document.getElementById('taskModal').style.display = 'none';
    currentTaskId = null;
}

function handleSaveTask() {
    console.log('Save button clicked!');
    
    const title = document.getElementById('taskTitle').value.trim();
    const deadline = document.getElementById('taskDeadline').value;
    const priority = document.getElementById('taskPriority').value;
    const category = document.getElementById('taskCategory').value;
    const notes = document.getElementById('taskNotes').value;

    if (!title || !deadline) {
        alert('Please fill in all required fields (Title and Deadline)');
        return;
    }

    const task = {
        id: currentTaskId || Date.now().toString(),
        title,
        deadline,
        priority,
        category,
        notes,
        completed: currentTaskId ? (tasks.find(t => t.id === currentTaskId)?.completed || false) : false,
        createdAt: currentTaskId ? (tasks.find(t => t.id === currentTaskId)?.createdAt || new Date().toISOString()) : new Date().toISOString()
    };

    if (currentTaskId) {
        const index = tasks.findIndex(t => t.id === currentTaskId);
        if (index !== -1) {
            tasks[index] = task;
        }
    } else {
        tasks.push(task);
    }

    saveTasks();
    updateStats();
    renderTasks();
    generateAIplan();
    updateCalendar();
    closeTaskModal();
    
    alert(`Task "${title}" saved successfully!`);
}

function deleteTask(id) {
    if (confirm('Are you sure you want to delete this task?')) {
        tasks = tasks.filter(t => t.id !== id);
        saveTasks();
        updateStats();
        renderTasks();
        generateAIplan();
        updateCalendar();
    }
}

function toggleTaskCompletion(id) {
    const task = tasks.find(t => t.id === id);
    task.completed = !task.completed;
    saveTasks();
    updateStats();
    renderTasks();
    generateAIplan();
}

function renderTasks() {
    const tasksList = document.getElementById('tasksList');
    const filteredTasks = getFilteredTasks();

    if (filteredTasks.length === 0) {
        tasksList.innerHTML = '<p style="text-align: center; color: #666; margin: 40px 0;">No tasks found. Add your first task to get started!</p>';
        return;
    }

    tasksList.innerHTML = filteredTasks.map(task => {
        const deadlineDate = new Date(task.deadline);
        const now = new Date();
        const daysUntilDeadline = Math.ceil((deadlineDate - now) / (1000 * 60 * 60 * 24));
        
        let taskClass = 'task-item';
        let riskIndicator = '';
        
        if (task.completed) {
            taskClass += ' completed';
        } else if (daysUntilDeadline < 0) {
            taskClass += ' overdue';
            riskIndicator = '<div class="risk-indicator risk-high">OVERDUE</div>';
        } else if (daysUntilDeadline <= 2 && task.priority === 'High') {
            taskClass += ' at-risk';
            riskIndicator = '<div class="risk-indicator risk-medium">AT RISK</div>';
        }

        return `
            <div class="${taskClass}">
                ${riskIndicator}
                <div class="task-header">
                    <div class="task-title">${task.title}</div>
                    <div class="task-meta">
                        <span class="priority-badge priority-${task.priority.toLowerCase()}">${task.priority}</span>
                        <span class="category-badge">${task.category}</span>
                    </div>
                </div>
                <div class="task-deadline">
                    📅 Due: ${deadlineDate.toLocaleDateString()} ${deadlineDate.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    ${daysUntilDeadline >= 0 ? `(${daysUntilDeadline} days remaining)` : ''}
                </div>
                ${task.notes ? `<div class="notes-preview">${formatNotes(task.notes)}</div>` : ''}
                <div class="task-actions">
                    <button class="btn btn-small ${task.completed ? 'btn-secondary' : ''}" 
                            onclick="toggleTaskCompletion('${task.id}')">
                        ${task.completed ? '↩️ Undo' : '✅ Complete'}
                    </button>
                    <button class="btn btn-small btn-secondary" onclick="openTaskModal('${task.id}')">✏️ Edit</button>
                    <button class="btn btn-small btn-secondary" onclick="deleteTask('${task.id}')">🗑️ Delete</button>
                </div>
            </div>
        `;
    }).join('');
}

function getFilteredTasks() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const categoryFilter = document.getElementById('categoryFilter').value;
    const priorityFilter = document.getElementById('priorityFilter').value;

    return tasks.filter(task => {
        const matchesSearch = task.title.toLowerCase().includes(searchTerm) || 
                            (task.notes && task.notes.toLowerCase().includes(searchTerm));
        const matchesCategory = !categoryFilter || task.category === categoryFilter;
        const matchesPriority = !priorityFilter || task.priority === priorityFilter;
        
        return matchesSearch && matchesCategory && matchesPriority;
    }).sort((a, b) => {
        // Sort by priority and deadline
        const priorityOrder = { 'High': 3, 'Medium': 2, 'Low': 1 };
        if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
            return priorityOrder[b.priority] - priorityOrder[a.priority];
        }
        return new Date(a.deadline) - new Date(b.deadline);
    });
}

function filterTasks() {
    renderTasks();
}

// Stats
function updateStats() {
    const total = tasks.length;
    const completed = tasks.filter(t => t.completed).length;
    const pending = total - completed;
    const overdue = tasks.filter(t => !t.completed && new Date(t.deadline) < new Date()).length;

    document.getElementById('totalTasks').textContent = total;
    document.getElementById('completedTasks').textContent = completed;
    document.getElementById('pendingTasks').textContent = pending;
    document.getElementById('overdueTasks').textContent = overdue;
}

// AI Planning
function generateAIplan() {
    const pendingTasks = tasks.filter(t => !t.completed);
    const suggestionsContent = document.getElementById('suggestionsContent');
    
    if (pendingTasks.length === 0) {
        suggestionsContent.innerHTML = '<div class="suggestion-item">🎉 Great job! You have no pending tasks. Time to add new goals or take a well-deserved break!</div>';
        return;
    }

    const today = new Date();
    const suggestions = [];

    // Identify overdue tasks
    const overdueTasks = pendingTasks.filter(t => new Date(t.deadline) < today);
    if (overdueTasks.length > 0) {
        suggestions.push(`🚨 <strong>Urgent:</strong> You have ${overdueTasks.length} overdue task(s). Focus on "${overdueTasks[0].title}" first.`);
    }

    // Identify high priority tasks due soon
    const urgentTasks = pendingTasks.filter(t => {
        const daysUntil = Math.ceil((new Date(t.deadline) - today) / (1000 * 60 * 60 * 24));
        return daysUntil <= 3 && t.priority === 'High' && !overdueTasks.includes(t);
    });

    if (urgentTasks.length > 0) {
        suggestions.push(`⏰ <strong>High Priority Soon:</strong> "${urgentTasks[0].title}" is due in ${Math.ceil((new Date(urgentTasks[0].deadline) - today) / (1000 * 60 * 60 * 24))} day(s).`);
    }

    // Study plan suggestion
    const todayTasks = pendingTasks.filter(t => {
        const daysUntil = Math.ceil((new Date(t.deadline) - today) / (1000 * 60 * 60 * 24));
        return daysUntil <= 7;
    }).slice(0, 3);

    if (todayTasks.length > 0) {
        suggestions.push(`📝 <strong>Today's Focus:</strong> Work on ${todayTasks.map(t => `"${t.title}"`).join(', ')} to stay ahead of your deadlines.`);
    }

    if (suggestions.length === 0) {
        suggestions.push('✨ <strong>All Clear:</strong> Your upcoming tasks are well-managed. Consider adding new study goals!');
    }

    suggestionsContent.innerHTML = suggestions.map(s => `<div class="suggestion-item">${s}</div>`).join('');
}

// View management
function switchView(view) {
    currentView = view;
    const tasksView = document.getElementById('tasksView');
    const calendarView = document.getElementById('calendarView');
    const toggleBtns = document.querySelectorAll('.toggle-btn');

    toggleBtns.forEach(btn => btn.classList.remove('active'));

    if (view === 'tasks') {
        tasksView.style.display = 'block';
        calendarView.style.display = 'none';
        toggleBtns[0].classList.add('active');
    } else {
        tasksView.style.display = 'none';
        calendarView.style.display = 'block';
        toggleBtns[1].classList.add('active');
        updateCalendar();
    }
}

function toggleView() {
    switchView(currentView === 'tasks' ? 'calendar' : 'tasks');
}

// Calendar functionality
function updateCalendar() {
    const monthNames = ["January", "February", "March", "April", "May", "June",
                      "July", "August", "September", "October", "November", "December"];
    document.getElementById('currentMonth').textContent = `${monthNames[currentDate.getMonth()]} ${currentDate.getFullYear()}`;

    const firstDay = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    const lastDay = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
    const startDate = new Date(firstDay);
    startDate.setDate(startDate.getDate() - firstDay.getDay());

    const calendarGrid = document.getElementById('calendarGrid');
    calendarGrid.innerHTML = '';

    for (let i = 0; i < 42; i++) {
        const cellDate = new Date(startDate);
        cellDate.setDate(startDate.getDate() + i);
        
        const tasksForDay = tasks.filter(t => {
            const taskDate = new Date(t.deadline);
            return taskDate.toDateString() === cellDate.toDateString();
        });

        const dayElement = document.createElement('div');
        dayElement.className = 'calendar-day';
        if (tasksForDay.length > 0) {
            dayElement.className += ' has-tasks';
        }

        dayElement.innerHTML = `
            <div class="day-number">${cellDate.getDate()}</div>
            <div class="day-tasks">${tasksForDay.length > 0 ? `${tasksForDay.length} task(s)` : ''}</div>
        `;

        dayElement.onclick = () => showDayTasks(cellDate, tasksForDay);
        calendarGrid.appendChild(dayElement);
    }
}

function previousMonth() {
    currentDate.setMonth(currentDate.getMonth() - 1);
    updateCalendar();
}

function nextMonth() {
    currentDate.setMonth(currentDate.getMonth() + 1);
    updateCalendar();
}

function showDayTasks(date, dayTasks) {
    if (dayTasks.length === 0) return;
    
    const taskList = dayTasks.map(t => `• ${t.title} (${t.priority} priority)`).join('\n');
    alert(`Tasks for ${date.toLocaleDateString()}:\n\n${taskList}`);
}

// Notes formatting
function formatText(command) {
    const textarea = document.getElementById('taskNotes');
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = textarea.value.substring(start, end);
    
    let formattedText;
    if (command === 'bold') {
        formattedText = `**${selectedText}**`;
    } else if (command === 'italic') {
        formattedText = `*${selectedText}*`;
    }
    
    textarea.value = textarea.value.substring(0, start) + formattedText + textarea.value.substring(end);
    textarea.focus();
}

function insertList() {
    const textarea = document.getElementById('taskNotes');
    const start = textarea.selectionStart;
    textarea.value = textarea.value.substring(0, start) + '\n• ' + textarea.value.substring(start);
    textarea.focus();
}

function insertLink() {
    const url = prompt('Enter URL:');
    const text = prompt('Enter link text:');
    if (url && text) {
        const textarea = document.getElementById('taskNotes');
        const start = textarea.selectionStart;
        textarea.value = textarea.value.substring(0, start) + `[${text}](${url})` + textarea.value.substring(start);
        textarea.focus();
    }
}

function formatNotes(notes) {
    return notes
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/• (.*?)(\n|$)/g, '<li>$1</li>')
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank">$1</a>')
        .replace(/\n/g, '<br>');
}

// Export/Import functionality
function showExportOptions() {
    const choice = confirm('Choose export format:\nOK = JSON\nCancel = CSV');
    if (choice) {
        exportJSON();
    } else {
        exportCSV();
    }
}

function exportJSON() {
    const dataStr = JSON.stringify(tasks, null, 2);
    const dataBlob = new Blob([dataStr], {type: 'application/json'});
    const url = URL.createObjectURL(dataBlob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `study_planner_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    
    URL.revokeObjectURL(url);
}

function exportCSV() {
    const headers = ['Title', 'Deadline', 'Priority', 'Category', 'Completed', 'Notes', 'Created At'];
    const csvData = tasks.map(task => [
        task.title,
        task.deadline,
        task.priority,
        task.category,
        task.completed,
        task.notes || '',
        task.createdAt
    ]);
    
    const csvContent = [headers, ...csvData].map(row => 
        row.map(field => `"${String(field).replace(/"/g, '""')}"`).join(',')
    ).join('\n');
    
    const dataBlob = new Blob([csvContent], {type: 'text/csv'});
    const url = URL.createObjectURL(dataBlob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `study_planner_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    
    URL.revokeObjectURL(url);
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            if (file.name.endsWith('.json')) {
                const importedTasks = JSON.parse(e.target.result);
                if (confirm(`Import ${importedTasks.length} tasks? This will replace your current tasks.`)) {
                    tasks = importedTasks;
                    saveTasks();
                    updateStats();
                    renderTasks();
                    generateAIplan();
                    updateCalendar();
                    alert('Tasks imported successfully!');
                }
            } else if (file.name.endsWith('.csv')) {
                // Simple CSV parsing
                const lines = e.target.result.split('\n');
                const headers = lines[0].split(',').map(h => h.replace(/"/g, ''));
                const importedTasks = [];
                
                for (let i = 1; i < lines.length; i++) {
                    if (lines[i].trim()) {
                        const values = lines[i].split(',').map(v => v.replace(/"/g, ''));
                        const task = {
                            id: Date.now().toString() + i,
                            title: values[0] || '',
                            deadline: values[1] || '',
                            priority: values[2] || 'Medium',
                            category: values[3] || 'Other',
                            completed: values[4] === 'true',
                            notes: values[5] || '',
                            createdAt: values[6] || new Date().toISOString()
                        };
                        importedTasks.push(task);
                    }
                }
                
                if (confirm(`Import ${importedTasks.length} tasks? This will replace your current tasks.`)) {
                    tasks = importedTasks;
                    saveTasks();
                    updateStats();
                    renderTasks();
                    generateAIplan();
                    updateCalendar();
                    alert('Tasks imported successfully!');
                }
            }
        } catch (error) {
            alert('Error importing file: ' + error.message);
        }
    };
    reader.readAsText(file);
}

// Modal close on outside click
window.onclick = function(event) {
    const modal = document.getElementById('taskModal');
    if (event.target === modal) {
        closeTaskModal();
    }
}

// Demo data for testing
function addDemoData() {
    const demoTasks = [
        {
            id: 'demo1',
            title: 'Study Calculus - Integration',
            deadline: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
            priority: 'High',
            category: 'Math',
            notes: 'Review **integration by parts** and practice problems 1-15',
            completed: false,
            createdAt: new Date().toISOString()
        },
        {
            id: 'demo2',
            title: 'Read Chapter 5 - Organic Chemistry',
            deadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
            priority: 'Medium',
            category: 'Science',
            notes: 'Focus on reaction mechanisms and stereochemistry',
            completed: false,
            createdAt: new Date().toISOString()
        },
        {
            id: 'demo3',
            title: 'Complete Essay on Shakespeare',
            deadline: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
            priority: 'High',
            category: 'Literature',
            notes: 'Analyze themes in *Hamlet* - 1500 words minimum',
            completed: false,
            createdAt: new Date().toISOString()
        }
    ];

    tasks = [...tasks, ...demoTasks];
    saveTasks();
    updateStats();
    renderTasks();
    generateAIplan();
    updateCalendar();
}

// Test function to verify all functions work
function testAllFunctions() {
    console.log('Testing all functions...');
    console.log('openTaskModal:', typeof openTaskModal);
    console.log('handleSaveTask:', typeof handleSaveTask);
    console.log('closeTaskModal:', typeof closeTaskModal);
    console.log('Tasks array:', tasks);
}

// Add demo data prompt (remove this in production)
setTimeout(() => {
    if (tasks.length === 0) {
        if (confirm('Would you like to add some demo tasks to see how the planner works?')) {
            addDemoData();
        }
    }
}, 1000);