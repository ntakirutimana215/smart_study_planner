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

// Data persistence (using localStorage for permanent storage)
function saveTasks() {
    try {
        localStorage.setItem('studyPlannerTasks', JSON.stringify(tasks));
        console.log('Tasks saved to localStorage:', tasks);
    } catch (e) {
        console.error('Error saving tasks:', e);
        // Fallback to in-memory storage if localStorage fails
    }
}

function loadTasks() {
    try {
        const saved = localStorage.getItem('studyPlannerTasks');
        if (saved) {
            tasks = JSON.parse(saved);
            console.log('Tasks loaded from localStorage:', tasks);
        } else {
            console.log('No saved tasks found, starting with empty array');
        }
    } catch (e) {
        console.error('Error loading tasks:', e);
        tasks = []; // Start with empty array if loading fails
    }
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

// Enhanced AI Planning System
function generateAIplan() {
    const pendingTasks = tasks.filter(t => !t.completed);
    const suggestionsContent = document.getElementById('suggestionsContent');
    
    if (pendingTasks.length === 0) {
        suggestionsContent.innerHTML = `
            <div class="suggestion-item">
                🎉 <strong>All Tasks Complete!</strong><br>
                Great job! Consider adding new learning goals or take time to review completed work.
            </div>
        `;
        return;
    }

    const today = new Date();
    const suggestions = [];
    
    // 1. Critical Analysis - Overdue Tasks
    const overdueTasks = pendingTasks.filter(t => new Date(t.deadline) < today)
        .sort((a, b) => {
            const overdueDaysA = Math.floor((today - new Date(a.deadline)) / (1000 * 60 * 60 * 24));
            const overdueDaysB = Math.floor((today - new Date(b.deadline)) / (1000 * 60 * 60 * 24));
            const priorityOrder = { 'High': 3, 'Medium': 2, 'Low': 1 };
            
            if (overdueDaysA !== overdueDaysB) {
                return overdueDaysB - overdueDaysA;
            }
            return priorityOrder[b.priority] - priorityOrder[a.priority];
        });

    if (overdueTasks.length > 0) {
        const mostCritical = overdueTasks[0];
        const overdueDays = Math.floor((today - new Date(mostCritical.deadline)) / (1000 * 60 * 60 * 24));
        
        suggestions.push(`
            🚨 <strong>IMMEDIATE ACTION REQUIRED</strong><br>
            <span style="color: #ff4444;">${overdueTasks.length} overdue task(s)</span><br>
            <strong>Start now:</strong> "${mostCritical.title}" (${overdueDays} days overdue)<br>
            <em>Tip: Break this into smaller 25-minute focused sessions</em>
        `);
    }
    
    // 2. Urgent Priority Analysis
    const urgentTasks = pendingTasks.filter(t => {
        const daysUntil = Math.ceil((new Date(t.deadline) - today) / (1000 * 60 * 60 * 24));
        return daysUntil >= 0 && daysUntil <= 3 && (t.priority === 'High' || daysUntil <= 1);
    }).sort((a, b) => {
        const daysA = Math.ceil((new Date(a.deadline) - today) / (1000 * 60 * 60 * 24));
        const daysB = Math.ceil((new Date(b.deadline) - today) / (1000 * 60 * 60 * 24));
        return daysA - daysB;
    });

    if (urgentTasks.length > 0 && overdueTasks.length === 0) {
        const nextTask = urgentTasks[0];
        const daysUntil = Math.ceil((new Date(nextTask.deadline) - today) / (1000 * 60 * 60 * 24));
        const timeText = daysUntil === 0 ? 'today' : daysUntil === 1 ? 'tomorrow' : `in ${daysUntil} days`;
        
        suggestions.push(`
            ⏰ <strong>HIGH PRIORITY ALERT</strong><br>
            "${nextTask.title}" is due ${timeText}<br>
            <strong>Recommended action:</strong> Allocate 2-3 hours today<br>
            <em>Category: ${nextTask.category} | Priority: ${nextTask.priority}</em>
        `);
    }
    
    // 3. Study Strategy Recommendations
    const tasksByPriority = {
        'High': pendingTasks.filter(t => t.priority === 'High'),
        'Medium': pendingTasks.filter(t => t.priority === 'Medium'),
        'Low': pendingTasks.filter(t => t.priority === 'Low')
    };

    const totalTasks = pendingTasks.length;
    const highPriorityRatio = tasksByPriority['High'].length / totalTasks;

    if (highPriorityRatio > 0.6) {
        suggestions.push(`
            📚 <strong>STUDY STRATEGY: Priority Overload</strong><br>
            ${tasksByPriority['High'].length} high-priority tasks detected<br>
            <strong>Recommended approach:</strong> Time-boxing method<br>
            • Dedicate 90-minute blocks to high-priority items<br>
            • Take 15-minute breaks between sessions
        `);
    } else if (totalTasks >= 3) {
        const categories = [...new Set(pendingTasks.map(t => t.category))];
        suggestions.push(`
            📚 <strong>STUDY STRATEGY: Balanced Approach</strong><br>
            ${categories.length} subject areas to manage<br>
            <strong>Recommended approach:</strong> Subject rotation<br>
            • Alternate between subjects to maintain focus<br>
            • Start with most challenging material
        `);
    } else {
        suggestions.push(`
            📚 <strong>STUDY STRATEGY: Focused Intensity</strong><br>
            Light task load - perfect for deep focus<br>
            <strong>Recommended approach:</strong> Deep work sessions<br>
            • 2-3 hour focused study blocks<br>
            • Aim for mastery rather than completion
        `);
    }

    // 4. Weekly Overview
    const weekTasks = pendingTasks.filter(t => {
        const daysUntil = Math.ceil((new Date(t.deadline) - today) / (1000 * 60 * 60 * 24));
        return daysUntil >= 0 && daysUntil <= 7;
    });

    if (weekTasks.length > 0) {
        const categoryBreakdown = {};
        weekTasks.forEach(t => {
            categoryBreakdown[t.category] = (categoryBreakdown[t.category] || 0) + 1;
        });

        const topCategory = Object.keys(categoryBreakdown).reduce((a, b) => 
            categoryBreakdown[a] > categoryBreakdown[b] ? a : b
        );

        suggestions.push(`
            📅 <strong>WEEKLY FOCUS AREA</strong><br>
            ${weekTasks.length} tasks this week • Primary focus: ${topCategory}<br>
            <strong>Weekly goal:</strong> Complete ${Math.ceil(weekTasks.length * 0.8)} tasks (80% target)<br>
            <em>Pace yourself: ${Math.ceil(weekTasks.length / 7)} tasks per day average</em>
        `);
    }

    // 5. Subject-Specific Recommendations
    if (pendingTasks.length > 0) {
        const nextTask = pendingTasks.sort((a, b) => {
            const priorityOrder = { 'High': 3, 'Medium': 2, 'Low': 1 };
            const daysA = Math.ceil((new Date(a.deadline) - today) / (1000 * 60 * 60 * 24));
            const daysB = Math.ceil((new Date(b.deadline) - today) / (1000 * 60 * 60 * 24));
            
            if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
                return priorityOrder[b.priority] - priorityOrder[a.priority];
            }
            return daysA - daysB;
        })[0];

        const studyMethod = getStudyMethodRecommendation(nextTask);
        suggestions.push(`
            🎯 <strong>NEXT ACTION: "${nextTask.title}"</strong><br>
            <strong>Study method for ${nextTask.category}:</strong><br>
            ${studyMethod}<br>
            <em>Estimated time: ${getRecommendedStudyTime(nextTask)}</em>
        `);
    }

    if (suggestions.length === 0) {
        suggestions.push('✨ <strong>All Clear:</strong> Your tasks are well-organized. Keep up the momentum!');
    }

    suggestionsContent.innerHTML = suggestions.map(s => `<div class="suggestion-item">${s}</div>`).join('');
}

// Helper functions for AI plan generation
function getStudyMethodRecommendation(task) {
    const methods = {
        'Math': '1. Review theory → 2. Work example problems → 3. Practice similar problems → 4. Check solutions',
        'Science': '1. Read concepts → 2. Create visual diagrams → 3. Practice questions → 4. Explain in your own words',
        'Literature': '1. Read text → 2. Identify themes → 3. Take detailed notes → 4. Write analysis',
        'History': '1. Create timeline → 2. Study key events → 3. Analyze cause/effect → 4. Practice essays',
        'Language': '1. Learn vocabulary → 2. Study grammar → 3. Practice reading → 4. Speaking exercises',
        'Programming': '1. Understand problem → 2. Plan solution → 3. Code & test → 4. Review & optimize',
        'Other': '1. Break into smaller tasks → 2. Research thoroughly → 3. Practice → 4. Review progress'
    };
    
    return methods[task.category] || methods['Other'];
}

function getRecommendedStudyTime(task) {
    const baseTime = {
        'High': '2-3 hours',
        'Medium': '1-2 hours', 
        'Low': '30-60 minutes'
    }[task.priority];

    // Add complexity factor based on notes length
    const notesLength = (task.notes || '').length;
    const complexityMultiplier = notesLength > 100 ? ' (allow extra time for complexity)' : '';
    return baseTime + complexityMultiplier;
}

// Detailed Schedule Generation (for the separate button)
function showDetailedPlan() {
    const pendingTasks = tasks.filter(t => !t.completed);
    
    if (pendingTasks.length === 0) {
        alert('No pending tasks to schedule!');
        return;
    }

    const scheduledTasks = generateOptimalSchedule();
    const modalContent = generateDetailedPlanModal(scheduledTasks);
    
    // Create and show detailed plan modal
    const existingModal = document.getElementById('planModal');
    if (existingModal) {
        existingModal.remove();
    }

    const planModal = document.createElement('div');
    planModal.id = 'planModal';
    planModal.className = 'modal';
    planModal.style.display = 'block';
    planModal.innerHTML = modalContent;
    
    document.body.appendChild(planModal);
}

function generateOptimalSchedule() {
    const pendingTasks = tasks.filter(t => !t.completed);
    const today = new Date();
    
    // Score tasks based on multiple factors
    const scoredTasks = pendingTasks.map(task => {
        const daysUntil = Math.ceil((new Date(task.deadline) - today) / (1000 * 60 * 60 * 24));
        const priorityScore = { 'High': 3, 'Medium': 2, 'Low': 1 }[task.priority];
        
        // Urgency score (higher = more urgent)
        let urgencyScore = 0;
        if (daysUntil < 0) urgencyScore = 10; // Overdue
        else if (daysUntil <= 1) urgencyScore = 8;
        else if (daysUntil <= 3) urgencyScore = 6;
        else if (daysUntil <= 7) urgencyScore = 4;
        else urgencyScore = 2;

        // Complexity estimation based on notes length and category
        const complexityFactors = {
            'Math': 1.2, 'Science': 1.2, 'Programming': 1.3,
            'Literature': 1.1, 'History': 1.0, 'Language': 1.0, 'Other': 1.0
        };
        const notesLength = (task.notes || '').length;
        const complexityScore = (notesLength > 100 ? 1.2 : 1.0) * complexityFactors[task.category];

        return {
            ...task,
            totalScore: (urgencyScore * 0.4) + (priorityScore * 0.4) + (complexityScore * 0.2),
            urgencyScore,
            complexityScore,
            daysUntil
        };
    }).sort((a, b) => b.totalScore - a.totalScore);

    return scoredTasks;
}

function generateDetailedPlanModal(scoredTasks) {
    const taskPlan = scoredTasks.slice(0, 7).map((task, index) => `
        <div style="padding: 15px; margin: 10px 0; background: #f8f9ff; border-radius: 10px; border-left: 4px solid #667eea;">
            <strong>${index + 1}. ${task.title}</strong><br>
            <small>Due: ${new Date(task.deadline).toLocaleDateString()} | ${task.category} | ${task.priority} Priority</small><br>
            <em>Urgency Score: ${task.urgencyScore.toFixed(1)} | Days until deadline: ${task.daysUntil}</em><br>
            <strong>Recommended time:</strong> ${getRecommendedStudyTime(task)}
        </div>
    `).join('');

    return `
        <div class="modal-content">
            <span class="close" onclick="closePlanModal()">&times;</span>
            <h3>AI-Generated Study Schedule</h3>
            <p><strong>Optimized based on urgency, priority, and complexity</strong></p>
            ${taskPlan}
            <div style="margin-top: 20px; padding: 15px; background: #e8f4fd; border-radius: 10px;">
                <strong>Study Tips:</strong><br>
                • Use Pomodoro Technique (25 min work + 5 min break)<br>
                • Study hardest subjects when you're most alert<br>
                • Review completed work before moving to next task<br>
                • Take longer breaks between different subjects
            </div>
        </div>
    `;
}

function closePlanModal() {
    const modal = document.getElementById('planModal');
    if (modal) {
        modal.remove();
    }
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
    console.log('generateAIplan:', typeof generateAIplan);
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