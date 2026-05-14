const express = require('express');
const cors = require('cors');  
const fs = require('fs');   //(чтение/запись db.json)
const path = require('path');   //пути к файлам

const app = express(); 
const PORT = 3000;
app.use(cors()); 
app.use(express.json()); 

const dbPath = path.join(__dirname, 'db.json');

// Функция: прочитать все заявки из файла
function readTicketsFromFile() {
  try {
    const data = fs.readFileSync(dbPath, 'utf8');  //пока читаем ничего больше не делаем
    const json = JSON.parse(data); // Превращаем JSON строку в объект JavaScript
    return json.tickets || []; // json - массив после парсинга, тикетс - его свойство (массив в массиве)
  } catch (error) {
    console.error('Ошибка чтения db.json:', error);
    return [];
  }
}

// Функция: записать массив заявок в файл
function writeTicketsToFile(tickets) {
  try {
    const dataToSave = {
      tickets: tickets
    };
    const jsonString = JSON.stringify(dataToSave, null, 2);// отступ 2 пробела для вложенных структур
    fs.writeFileSync(dbPath, jsonString, 'utf8');
    return true;
  } catch (error) {
    console.error('Ошибка записи в db.json:', error);
    return false;
  }
}

app.use(express.static(path.join(__dirname, '../frontend')));

//ЭНДПОЙНТЫ


//  GET /api/tickets - получить все заявки 
app.get('/api/tickets', (req,res) => {
    const tickets = readTicketsFromFile();
    res.status(200).json(tickets)
});

//  POST /api/tickets - создать новую заявку
app.post('/api/tickets', (req, res) => {
    const { animalId, problem, priority, type, coordinates, photo } = req.body;
    
    // === РАСШИРЕННАЯ ВАЛИДАЦИЯ ===
    const errors = [];
    
    if (!animalId || animalId.trim() === '') {
        errors.push('Номер овцы обязателен');
    }
    
    if (!problem || problem.trim() === '') {
        errors.push('Описание проблемы обязательно');
    }
    
    if (problem && problem.length < 3) {
        errors.push('Описание должно содержать минимум 3 символа');
    }
    
    if (priority && !['critical', 'waiting', 'planned'].includes(priority)) {
        errors.push('Некорректное значение срочности');
    }
    
    if (type && !['treatment', 'shearing', 'feed'].includes(type)) {
        errors.push('Некорректный тип заявки');
    }
    
    if (errors.length > 0) {
        return res.status(400).json({ 
            error: 'Ошибка валидации',
            details: errors 
        });
    }

  
    const tickets = readTicketsFromFile();

    const newTicket = {
        id: Date.now(),                    // Уникальный ID 
        animalId: animalId,                // Номер овцы
        problem: problem,                  // Описание проблемы
        priority: priority || 'waiting',   // Срочность (если не указано - "терпит")
        type: type || 'treatment',         // Тип (если не указано - "лечение")
        coordinates: coordinates || null,  // GPS координаты (опционально)
        photo: photo || null,              // Фото (опционально)
        status: 'new',                     // Статус заявки (новая, в работе, выполнена)
        createdAt: new Date().toISOString(), // Дата создания в формате ISO
        synced: true                       // На сервере заявка всегда синхронизирована
    };
    
    tickets.push(newTicket);
    const saved = writeTicketsToFile(tickets);
    if (!saved) {
        return res.status(500).json({ 
            error: 'Не удалось сохранить заявку'
        });
    }
    res.status(201).json(newTicket);
})


//  PATCH /api/tickets/:id - обновить часть полей заявки 
app.patch('/api/tickets/:id', (req, res) => {
    const id = parseInt(req.params.id);
    const updates = req.body;
    const tickets = readTicketsFromFile();
    const ticketIndex = tickets.findIndex(t => t.id === id);
    if (ticketIndex === -1) {
        return res.status(404).json({ error: 'Заявка не найдена' });
    }
    tickets[ticketIndex] = {
        ...tickets[ticketIndex],   
        ...updates,              
        id: tickets[ticketIndex].id,        
        createdAt: tickets[ticketIndex].createdAt,  
        synced: true              
    };
    writeTicketsToFile(tickets);
    res.status(200).json(tickets[ticketIndex]);
});

//  DELETE /api/tickets/:id - удалить заявку 
app.delete('/api/tickets/:id', (req, res) => {
    const id = parseInt(req.params.id);
    const tickets = readTicketsFromFile();
    const newTickets = tickets.filter(t => t.id !== id); //оставляем все заявки, кроме той, которую нужно удалить
    if (newTickets.length === tickets.length) {
        return res.status(404).json({ error: 'Заявка не найдена' });
    }
    writeTicketsToFile(newTickets);
    res.status(204).send();
})

// ЗАПУСКАЕМ СЕРВЕР
app.listen(PORT, () => {
  console.log(`🐑 Сервер запущен на http://localhost:${PORT}`);
});

