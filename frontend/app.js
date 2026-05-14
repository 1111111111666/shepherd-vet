// ============================================
// 1. ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ
// ============================================

let allTickets = [];     
let currentPriorityFilter = 'all';  
let currentTypeFilter = 'all';    
const API_URL = 'http://localhost:3000/api/tickets';

// ============================================
// 2. ИНИЦИАЛИЗАЦИЯ
// ============================================

document.addEventListener('DOMContentLoaded', async () => {
    await loadTickets();
    setupEventListeners();
    setupOnlineOfflineIndicator();
    if (navigator.onLine) {
        await syncWithServer();
    }
});

// ============================================
// 3. РАБОТА С LOCALSTORAGE
// ============================================

function saveToLocalStorage(tickets) {
    localStorage.setItem('shepherdTickets', JSON.stringify(tickets));
}

function loadFromLocalStorage() {
    const data = localStorage.getItem('shepherdTickets');
    if (data) {
        return JSON.parse(data);
    }
    return [];
}

// ============================================
// 4. ЗАГРУЗКА ЗАЯВОК
// ============================================

async function loadTickets() {
    // Пытаемся загрузить с сервера
    if (navigator.onLine) {
        try {
            const response = await fetch(API_URL);
            if (response.ok) {
                const serverTickets = await response.json();
                allTickets = serverTickets;
                saveToLocalStorage(allTickets);
                renderTickets();
                return;
            }
        } catch (error) {
            console.log('Не удалось загрузить с сервера, загружаем из localStorage');
        }
    }
    
    // Если нет интернета или ошибка — грузим из localStorage
    const localTickets = loadFromLocalStorage();
    allTickets = localTickets;
    renderTickets();
}

// ============================================
// 5. СОЗДАНИЕ КАРТОЧКИ (БЕЗ РАЗВОРОТА)
// ============================================

function createTicketCard(ticket) {
    let priorityClass = '';
    let priorityText = '';
    let priorityBadgeClass = '';
    
    switch (ticket.priority) {
        case 'critical':
            priorityClass = 'critical';
            priorityText = '🔴 Критично';
            priorityBadgeClass = 'priority-critical';
            break;
        case 'waiting':
            priorityClass = 'waiting';
            priorityText = '🟡 Терпит';
            priorityBadgeClass = 'priority-waiting';
            break;
        case 'planned':
            priorityClass = 'planned';
            priorityText = '🟢 Плановое';
            priorityBadgeClass = 'priority-planned';
            break;
        default:
            priorityClass = 'waiting';
            priorityText = '🟡 Терпит';
            priorityBadgeClass = 'priority-waiting';
    }
    
    let typeText = '';
    switch (ticket.type) {
        case 'treatment': typeText = '💊 Лечение'; break;
        case 'shearing': typeText = '✂️ Стрижка'; break;
        case 'feed': typeText = '🌾 Корм'; break;
        default: typeText = '💊 Лечение';
    }
    
    const date = ticket.createdAt ? new Date(ticket.createdAt) : new Date();
    const formattedDate = `${date.getDate().toString().padStart(2, '0')}.${(date.getMonth()+1).toString().padStart(2, '0')}.${date.getFullYear()} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
    
    // Индикатор синхронизации (для офлайн-заявок)
    const syncIcon = ticket.synced === false ? ' 📱(черновик)' : '';
    
    return `
        <div class="ticket-card ${priorityClass}" data-id="${ticket.id}">
            <div class="ticket-header">
                <div>
                    <span class="priority-badge ${priorityBadgeClass}">${priorityText}</span>
                    <span class="type-badge">${typeText}</span>
                </div>
            </div>
            <div class="ticket-animal">
                🐑 ${ticket.animalId}${syncIcon}
            </div>
            <div class="ticket-problem">
                ${ticket.problem}
            </div>
            <div class="ticket-meta">
                <span>🕐 ${formattedDate}</span>
                ${ticket.coordinates ? `<span>📍 ${ticket.coordinates}</span>` : ''}
            </div>
        </div>
    `;
}

// ============================================
// 6. ОТРИСОВКА КАРТОЧЕК
// ============================================

function renderTickets() {
    const container = document.getElementById('ticketsContainer');
    if (!container) return;
    
    let filteredTickets = [...allTickets];
    
    if (currentPriorityFilter !== 'all') {
        filteredTickets = filteredTickets.filter(t => t.priority === currentPriorityFilter);
    }
    if (currentTypeFilter !== 'all') {
        filteredTickets = filteredTickets.filter(t => t.type === currentTypeFilter);
    }
    
    if (filteredTickets.length === 0) {
        container.innerHTML = '<div class="loading">🐑 Нет заявок. Создайте первую!</div>';
        return;
    }
    
    container.innerHTML = filteredTickets.map(ticket => createTicketCard(ticket)).join('');
    
    // Добавляем обработчик клика на карточку
    document.querySelectorAll('.ticket-card').forEach(card => {
        card.addEventListener('click', () => {
            const ticketId = parseInt(card.dataset.id);
            const ticket = filteredTickets.find(t => t.id === ticketId);
            if (ticket) {
                showTicketDetailsModal(ticket);
            }
        });
    });
}

// ============================================
// 7. МОДАЛКА С ДЕТАЛЯМИ (С КНОПКОЙ УДАЛЕНИЯ)
// ============================================

function showTicketDetailsModal(ticket) {
    const modal = document.getElementById('modal');
    const modalBody = document.getElementById('modalBody');
    if (!modal || !modalBody) return;
    
    const date = ticket.createdAt ? new Date(ticket.createdAt) : new Date();
    const formattedDate = `${date.getDate().toString().padStart(2, '0')}.${(date.getMonth()+1).toString().padStart(2, '0')}.${date.getFullYear()} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
    
    let priorityText = '';
    switch (ticket.priority) {
        case 'critical': priorityText = '🔴 Критично'; break;
        case 'waiting': priorityText = '🟡 Терпит'; break;
        case 'planned': priorityText = '🟢 Плановое'; break;
        default: priorityText = '🟡 Терпит';
    }
    
    let typeText = '';
    switch (ticket.type) {
        case 'treatment': typeText = '💊 Лечение'; break;
        case 'shearing': typeText = '✂️ Стрижка'; break;
        case 'feed': typeText = '🌾 Корм'; break;
        default: typeText = '💊 Лечение';
    }
    
    // Карта (если есть координаты)
    let mapHtml = '';
    if (ticket.coordinates) {
        const parts = ticket.coordinates.split(',');
        if (parts.length === 2) {
            const lat = parseFloat(parts[0]);
            const lon = parseFloat(parts[1]);
            if (!isNaN(lat) && !isNaN(lon)) {
                mapHtml = `
                    <div class="form-group">
                        <label>🗺️ Карта</label>
                        <iframe 
                            width="100%" 
                            height="250" 
                            frameborder="0" 
                            style="border-radius: 10px; border: 1px solid #ddd;"
                            src="https://www.openstreetmap.org/export/embed.html?bbox=${lon-0.01},${lat-0.01},${lon+0.01},${lat+0.01}&layer=mapnik&marker=${lat},${lon}">
                        </iframe>
                        <a href="https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}" target="_blank" style="display:block; margin-top:5px; color:#2d5a27;">
                            🧭 Открыть в полном размере
                        </a>
                    </div>
                `;
            }
        }
    }
    
    modalBody.innerHTML = `
        <h2 style="margin-bottom: 25px; padding-bottom: 10px; border-bottom: 2px solid #2d5a27;">🐑 Детали заявки</h2>
        <div class="form-group">
            <label>Номер овцы:</label>
            <div style="font-size: 1.2rem; font-weight: bold;">${escapeHtml(ticket.animalId)}</div>
        </div>
        <div class="form-group">
            <label>Проблема:</label>
            <div style="background: #f5f5f5; padding: 10px; border-radius: 10px;">${escapeHtml(ticket.problem)}</div>
        </div>
        <div class="form-group">
            <label>Срочность:</label>
            <div>${priorityText}</div>
        </div>
        <div class="form-group">
            <label>Тип:</label>
            <div>${typeText}</div>
        </div>
        <div class="form-group">
            <label>Дата создания:</label>
            <div>${formattedDate}</div>
        </div>
        ${ticket.coordinates ? `
            <div class="form-group">
                <label>📍 Координаты:</label>
                <div>${escapeHtml(ticket.coordinates)}</div>
            </div>
        ` : ''}
        ${mapHtml}
        ${ticket.photo ? `
            <div class="form-group">
                <label>📸 Фото:</label>
                <img src="${ticket.photo}" alt="Фото овцы" style="max-width: 100%; border-radius: 10px;">
            </div>
        ` : ''}
       <div style="display: flex; gap: 10px; margin-top: 15px;">
    <button onclick="window.editTicket(${ticket.id})" style="flex: 1; background:#2196f3; color:white; border:none; padding: 12px; border-radius: 10px; cursor:pointer; font-weight: bold;">
        ✏️ Редактировать
    </button>
    <button onclick="window.deleteTicketAndCloseModal(${ticket.id})" style="flex: 1; background:#f44336; color:white; border:none; padding: 12px; border-radius: 10px; cursor:pointer; font-weight: bold;">
        🗑️ Удалить
    </button>
    <button onclick="window.closeModal()" class="btn-submit" style="background: #666; margin: 0;">Закрыть</button>
</div>
    `;
    
    modal.classList.add('show');
}

// ============================================
// 8. ПОКАЗ МОДАЛКИ СОЗДАНИЯ ЗАЯВКИ
// ============================================

function showCreateTicketModal() {
    const modal = document.getElementById('modal');
    const modalBody = document.getElementById('modalBody');
    if (!modal || !modalBody) return;
    
    modalBody.innerHTML = `
       <h2 style="margin-bottom: 25px; padding-bottom: 10px; border-bottom: 2px solid #2d5a27;">➕ Новая заявка</h2>
        <form id="createTicketForm">
            <div class="form-group">
                <label>Номер овцы *</label>
                <input type="number" id="animalId" required placeholder="Например: 427" step="1" min="1" inputmode="numeric">
            </div>
            <div class="form-group">
                <label>Проблема *</label>
                <textarea id="problem" placeholder="Что случилось? Хромает, кашель, нужна стрижка..."></textarea>
            </div>
            <div class="form-group">
                <label>Срочность</label>
                <select id="priority">
                    <option value="critical">🔴 Критично</option>
                    <option value="waiting" selected>🟡 Терпит</option>
                    <option value="planned">🟢 Плановое</option>
                </select>
            </div>
            <div class="form-group">
                <label>Тип</label>
                <select id="type">
                    <option value="treatment">💊 Лечение</option>
                    <option value="shearing">✂️ Стрижка</option>
                    <option value="feed">🌾 Корм</option>
                </select>
            </div>
            <div class="form-group">
                <label>📍 Мои координаты (GPS)</label>
                <button type="button" id="getLocationBtn" style="padding: 8px; margin-bottom: 8px; background:#2d5a27; color:white; border:none; border-radius:5px; cursor:pointer;">Получить координаты</button>
                <input type="text" id="coordinates" placeholder="Или введите вручную: 42.878, 74.612">
            </div>
            <div class="form-group">
                <label>📸 Фото</label>
                <input type="file" id="photo" accept="image/*">
            </div>
            <button type="submit" class="btn-submit">✅ Создать заявку</button>
        </form>
        <button onclick="window.closeModal()" style="margin-top:10px; width:100%; padding:10px; background:#999; color:white; border:none; border-radius:10px; cursor:pointer;">Отмена</button>
    `;
    
    modal.classList.add('show');
    
    // Кнопка GPS
    const getLocationBtn = document.getElementById('getLocationBtn');
    if (getLocationBtn) {
        getLocationBtn.addEventListener('click', () => {
            if (navigator.geolocation) {
                navigator.geolocation.getCurrentPosition((position) => {
                    const coords = `${position.coords.latitude}, ${position.coords.longitude}`;
                    document.getElementById('coordinates').value = coords;
                }, () => {
                    alert('Не удалось получить координаты');
                });
            } else {
                alert('GPS не поддерживается');
            }
        });
    }
    
    // Отправка формы
    const form = document.getElementById('createTicketForm');
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            await createTicket();
        });
    }
}

// ============================================
// 9. СОЗДАНИЕ ЗАЯВКИ
// ============================================
async function createTicket() {
    const animalId = document.getElementById('animalId').value.trim();
    const problem = document.getElementById('problem').value.trim();
    
    // === ВАЛИДАЦИЯ ===
    // Номер овцы: только цифры
    if (!animalId) {
        alert('❌ Введите номер овцы!');
        return;
    }
    
    // Проверяем, что номер овцы состоит только из цифр
    const onlyDigits = /^\d+$/.test(animalId);
    if (!onlyDigits) {
        alert('❌ Номер овцы должен содержать только цифры! (например: 427)');
        return;
    }
    
    // Описание проблемы: необязательное поле, но если есть - проверяем длину
    if (problem && problem.length < 3) {
        alert('❌ Если вы пишете описание, оно должно содержать минимум 3 символа');
        return;
    }
    
    const priority = document.getElementById('priority').value;
    const type = document.getElementById('type').value;
    const coordinates = document.getElementById('coordinates').value || null;
    
    // Фото
    let photoBase64 = null;
    const photoFile = document.getElementById('photo').files[0];
    if (photoFile) {
        photoBase64 = await fileToBase64(photoFile);
    }
    
    const newTicket = {
        id: Date.now(),
        animalId,
        problem: problem || '',  // если пусто - сохраняем пустую строку
        priority,
        type,
        coordinates,
        photo: photoBase64,
        status: 'new',
        createdAt: new Date().toISOString(),
        synced: false
    };
    
    // Сохраняем в localStorage
    const localTickets = loadFromLocalStorage();
    localTickets.push(newTicket);
    saveToLocalStorage(localTickets);
    
    // Обновляем allTickets
    allTickets.push(newTicket);
    renderTickets();
    
    closeModal();
    
    // Если есть интернет — сразу синхронизируем
    if (navigator.onLine) {
        await syncWithServer();
    } else {
        alert('Заявка сохранена локально. Когда появится интернет — она отправится автоматически.');
    }
}

// Преобразование файла в base64
function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result);
        reader.onerror = error => reject(error);
    });
}

// ============================================
// 10. СИНХРОНИЗАЦИЯ С СЕРВЕРОМ
// ============================================

async function syncWithServer() {
    const localTickets = loadFromLocalStorage();
    const unsynced = localTickets.filter(t => t.synced === false);
    
    if (unsynced.length === 0) return;
    
    console.log(`🔄 Синхронизация ${unsynced.length} заявок...`);
    
    for (const ticket of unsynced) {
        try {
            const { synced, ...ticketToSend } = ticket;
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(ticketToSend)
            });
            
            if (response.ok) {
                const updatedLocal = loadFromLocalStorage().filter(t => t.id !== ticket.id);
                saveToLocalStorage(updatedLocal);
                console.log(`✅ Заявка ${ticket.id} синхронизирована`);
            }
        } catch (error) {
            console.log(`❌ Ошибка синхронизации ${ticket.id}:`, error);
        }
    }
    await loadTickets();
}

// ============================================
// 11. УДАЛЕНИЕ ЗАЯВКИ
// ============================================

async function deleteTicketAndCloseModal(ticketId) {
    if (!confirm('Удалить заявку?')) return;
    
    closeModal();
    
    // Удаляем из localStorage
    const localTickets = loadFromLocalStorage();
    const newLocal = localTickets.filter(t => t.id !== ticketId);
    saveToLocalStorage(newLocal);
    
    // Если есть интернет — удаляем и на сервере
    if (navigator.onLine) {
        try {
            await fetch(`${API_URL}/${ticketId}`, { method: 'DELETE' });
        } catch (error) {
            console.log('Ошибка удаления на сервере');
        }
    }
    
    await loadTickets();
}

// ============================================
// 12. ЗАКРЫТИЕ МОДАЛКИ
// ============================================

function closeModal() {
    const modal = document.getElementById('modal');
    if (modal) {
        modal.classList.remove('show');
    }
}

// ============================================
// 13. НАСТРОЙКА СОБЫТИЙ
// ============================================

function setupEventListeners() {
    const addBtn = document.getElementById('addTicketBtn');
    if (addBtn) {
        addBtn.addEventListener('click', showCreateTicketModal);
    }
    
    // Фильтры по приоритету
    document.querySelectorAll('[data-priority]').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('[data-priority]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentPriorityFilter = btn.dataset.priority;
            renderTickets();
        });
    });
    
    // Фильтры по типу
    document.querySelectorAll('[data-type]').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('[data-type]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentTypeFilter = btn.dataset.type;
            renderTickets();
        });
    });
    
    // Крестик закрытия
    const closeBtn = document.querySelector('.close');
    if (closeBtn) {
        closeBtn.addEventListener('click', closeModal);
    }
    
    // Клик вне модалки
    window.addEventListener('click', (e) => {
        const modal = document.getElementById('modal');
        if (e.target === modal) {
            closeModal();
        }
    });
}

// ============================================
// 14. ИНДИКАТОР ОНЛАЙН/ОФЛАЙН
// ============================================

function setupOnlineOfflineIndicator() {
    const statusDiv = document.getElementById('onlineStatus');
    if (!statusDiv) return;
    
    function updateStatus() {
        if (navigator.onLine) {
            statusDiv.className = 'status online';
            statusDiv.innerHTML = '🟢 Онлайн';
            syncWithServer();
        } else {
            statusDiv.className = 'status offline';
            statusDiv.innerHTML = '🔴 Офлайн';
        }
    }
    
    window.addEventListener('online', updateStatus);
    window.addEventListener('offline', updateStatus);
    updateStatus();
}

// ============================================
// 15. ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ============================================

function escapeHtml(str) {
    if (!str) return '';
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}


// РЕДАКТИРОВАНИЕ ЗАЯВКИ
async function editTicket(ticketId) {
    // Находим заявку
    const ticket = allTickets.find(t => t.id === ticketId);
    if (!ticket) return;
    
    const modal = document.getElementById('modal');
    const modalBody = document.getElementById('modalBody');
    
    modalBody.innerHTML = `
        <h2 style="margin-bottom: 25px; padding-bottom: 10px; border-bottom: 2px solid #2d5a27;">✏️ Редактировать заявку</h2>
        <form id="editTicketForm">
            <div class="form-group">
                <label>Номер овцы *</label>
                <input type="number" id="animalId" required value="${ticket.animalId}" step="1" min="1" inputmode="numeric">
            </div>
            <div class="form-group">
                <label>Проблема *</label>
                <textarea id="problem" required>${escapeHtml(ticket.problem)}</textarea>
            </div>
            <div class="form-group">
                <label>Срочность</label>
                <select id="priority">
                    <option value="critical" ${ticket.priority === 'critical' ? 'selected' : ''}>🔴 Критично</option>
                    <option value="waiting" ${ticket.priority === 'waiting' ? 'selected' : ''}>🟡 Терпит</option>
                    <option value="planned" ${ticket.priority === 'planned' ? 'selected' : ''}>🟢 Плановое</option>
                </select>
            </div>
            <div class="form-group">
                <label>Тип</label>
                <select id="type">
                    <option value="treatment" ${ticket.type === 'treatment' ? 'selected' : ''}>💊 Лечение</option>
                    <option value="shearing" ${ticket.type === 'shearing' ? 'selected' : ''}>✂️ Стрижка</option>
                    <option value="feed" ${ticket.type === 'feed' ? 'selected' : ''}>🌾 Корм</option>
                </select>
            </div>
            <button type="submit" class="btn-submit">💾 Сохранить изменения</button>
        </form>
        <button onclick="closeModal()" style="margin-top:10px; width:100%; padding:10px; background:#999; color:white; border:none; border-radius:10px; cursor:pointer;">Отмена</button>
    `;
    
    modal.classList.add('show');
    
    const form = document.getElementById('editTicketForm');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        await saveEditedTicket(ticket.id);
    });
}

async function saveEditedTicket(ticketId) {
    const animalId = document.getElementById('animalId').value;
    const problem = document.getElementById('problem').value;
    const priority = document.getElementById('priority').value;
    const type = document.getElementById('type').value;
    
    const updates = { animalId, problem, priority, type };
    
    // Обновляем локально
    const localTickets = loadFromLocalStorage();
    const localIndex = localTickets.findIndex(t => t.id === ticketId);
    if (localIndex !== -1) {
        localTickets[localIndex] = { ...localTickets[localIndex], ...updates };
        saveToLocalStorage(localTickets);
    }
    
    // Обновляем allTickets
    const allIndex = allTickets.findIndex(t => t.id === ticketId);
    if (allIndex !== -1) {
        allTickets[allIndex] = { ...allTickets[allIndex], ...updates };
    }
    
    // Если есть интернет — обновляем на сервере
    if (navigator.onLine) {
        try {
            await fetch(`${API_URL}/${ticketId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updates)
            });
        } catch (error) {
            console.log('Ошибка синхронизации редактирования');
        }
    }
    
    closeModal();
    renderTickets();
}
// ============================================
// 16. ГЛОБАЛЬНЫЕ ФУНКЦИИ ДЛЯ HTML
// ============================================

window.deleteTicketAndCloseModal = deleteTicketAndCloseModal;
window.closeModal = closeModal;
window.showCreateTicketModal = showCreateTicketModal;
window.editTicket = editTicket;

// ============================================
// 17. РЕГИСТРАЦИЯ SERVICE WORKER (PWA)
// ============================================

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then((registration) => {
                console.log('✅ Service Worker зарегистрирован:', registration);
            })
            .catch((error) => {
                console.log('❌ Ошибка регистрации Service Worker:', error);
            });
    });
}

