/**
 * Главный JavaScript файл для управления балансами игроков
 * Обрабатывает взаимодействие с API и управление интерфейсом
 */

// Конфигурация API
const API_CONFIG = {
    baseUrl: 'https://dev-space.su/api/v1'
};

// Глобальное состояние приложения
let appState = {
    devices: [],
    selectedDevice: null,
    players: [],
    isLoading: false
};

// DOM элементы
const elements = {
    devicesList: document.getElementById('devicesList'),
    playersList: document.getElementById('playersList'),
    playersContainer: document.getElementById('playersContainer'),
    welcomeMessage: document.getElementById('welcomeMessage'),
    selectedDeviceName: document.getElementById('selectedDeviceName'),
    loadingSpinner: document.getElementById('loadingSpinner'),
    playersLoadingSpinner: document.getElementById('playersLoadingSpinner'),
    alertContainer: document.getElementById('alertContainer'),
    alert: document.getElementById('alert'),
    alertMessage: document.getElementById('alertMessage'),
    refreshBtn: document.getElementById('refreshBtn'),
    balanceModal: new bootstrap.Modal(document.getElementById('balanceModal')),
    modalPlayerName: document.getElementById('modalPlayerName'),
    modalCurrentBalance: document.getElementById('modalCurrentBalance'),
    pinpadDisplay: document.getElementById('pinpadDisplay'),
    depositBtn: document.getElementById('depositBtn'),
    withdrawBtn: document.getElementById('withdrawBtn')
};



/**
 * Инициализация приложения
 */
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
    setupEventListeners();
});

/**
 * Настройка обработчиков событий
 */
function setupEventListeners() {
    // Кнопка обновления
    elements.refreshBtn.addEventListener('click', loadDevices);
    
    // Кнопки в модальном окне
    elements.depositBtn.addEventListener('click', () => handleBalanceOperation('deposit'));
    elements.withdrawBtn.addEventListener('click', () => handleBalanceOperation('withdraw'));
    
    // Обработчики для цифрового пинпада
    setupPinpadEventListeners();
    
    // Закрытие алертов
    document.addEventListener('click', function(e) {
        if (e.target.matches('.btn-close')) {
            hideAlert();
        }
    });
}

/**
 * Настройка обработчиков событий для цифрового пинпада
 */
function setupPinpadEventListeners() {
    // Обработка нажатий цифровых кнопок
    document.querySelectorAll('.pinpad-btn[data-number]').forEach(btn => {
        btn.addEventListener('click', function() {
            const number = this.getAttribute('data-number');
            addNumberToPinpad(number);
        });
    });

    // Кнопка очистки (C)
    document.querySelector('.pinpad-clear').addEventListener('click', function() {
        clearPinpad();
    });

    // Кнопка backspace
    document.querySelector('.pinpad-backspace').addEventListener('click', function() {
        backspacePinpad();
    });

    // Обработка клавиатурного ввода
    document.addEventListener('keydown', function(e) {
        // Проверяем, открыто ли модальное окно
        if (elements.balanceModal._element.classList.contains('show')) {
            if (e.key >= '0' && e.key <= '9') {
                e.preventDefault();
                addNumberToPinpad(e.key);
            } else if (e.key === 'Backspace') {
                e.preventDefault();
                backspacePinpad();
            } else if (e.key === 'Delete' || e.key === 'c' || e.key === 'C') {
                e.preventDefault();
                clearPinpad();
            } else if (e.key === 'Enter') {
                e.preventDefault();
                // По умолчанию выполняем операцию внесения
                handleBalanceOperation('deposit');
            }
        }
    });
}

/**
 * Инициализация приложения
 */
async function initializeApp() {
    showLoading(true);
    try {
        await loadDevices();
        showAlert('Приложение успешно загружено', 'success');
    } catch (error) {
        showAlert('Ошибка при загрузке приложения', 'danger');
        console.error('Initialization error:', error);
    } finally {
        showLoading(false);
    }
}

/**
 * Загрузка списка устройств
 */
async function loadDevices() {
    showLoading(true);
    try {
        const response = await fetch(`${API_CONFIG.baseUrl}/a/devices/`);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const devices = await response.json();
        
        appState.devices = devices;
        renderDevices();
        
    } catch (error) {
        showAlert('Ошибка при загрузке устройств: ' + error.message, 'danger');
        console.error('Error loading devices:', error);
    } finally {
        showLoading(false);
    }
}

/**
 * Загрузка информации об устройстве и его игроках
 */
async function loadDeviceDetails(deviceId) {
    showPlayersLoading(true);
    try {
        const response = await fetch(`${API_CONFIG.baseUrl}/a/devices/${deviceId}/`);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const device = await response.json();

        appState.selectedDevice = device;
        appState.players = device.places || [];
        renderPlayers();
        
    } catch (error) {
        showAlert('Ошибка при загрузке данных устройства: ' + error.message, 'danger');
        console.error('Error loading device details:', error);
    } finally {
        showPlayersLoading(false);
    }
}

/**
 * Обновление баланса игрока
 */
async function updatePlayerBalance(deviceId, placeId, delta) {
    try {
        const response = await fetch(
            `${API_CONFIG.baseUrl}/a/devices/${deviceId}/place/${placeId}/update`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ delta: delta })
            }
        );
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.err || `HTTP error! status: ${response.status}`);
        }
        
        const updatedPlace = await response.json();
        
        // Обновляем локальное состояние
        const playerIndex = appState.players.findIndex(p => p.place === placeId);
        if (playerIndex !== -1) {
            appState.players[playerIndex] = updatedPlace;
            renderPlayersWithAnimation();
        }
        
        return updatedPlace;
        
    } catch (error) {
        throw error;
    }
}

/**
 * Отображение списка устройств
 */
function renderDevices() {
    if (!appState.devices || appState.devices.length === 0) {
        elements.devicesList.innerHTML = `
            <div class="empty-state">
                <i class="bi bi-phone-x"></i>
                <h5>Устройства не найдены</h5>
                <p>Нет доступных устройств для отображения</p>
            </div>
        `;
        return;
    }
    
    elements.devicesList.innerHTML = appState.devices.map(device => `
        <div class="list-group-item device-item fade-in" 
             data-device-id="${device.id}"
             onclick="selectDevice(${device.id})">
            <div class="d-flex justify-content-between align-items-center">
                <div>
                    <h6 class="mb-1 fw-bold">${escapeHtml(device.name)}</h6>
                    <small class="text-muted">
                        <i class="bi bi-people"></i> 
                        ${device.places ? device.places.length : 0} игроков
                    </small>
                </div>
                <div class="text-end">
                    <i class="bi bi-chevron-right"></i>
                </div>
            </div>
        </div>
    `).join('');
}

/**
 * Отображение списка игроков
 */
function renderPlayers() {
    if (!appState.players || appState.players.length === 0) {
        elements.playersList.innerHTML = `
            <div class="col-12">
                <div class="empty-state fade-in">
                    <i class="bi bi-person-x"></i>
                    <h5>Игроки не найдены</h5>
                    <p>На данном устройстве нет активных игроков</p>
                </div>
            </div>
        `;
        return;
    }
    
    // Очищаем содержимое и добавляем карточки игроков
    elements.playersList.innerHTML = '';
    
    appState.players.forEach((player, index) => {
        const balanceClass = player.balances > 0 ? 'balance-positive' : 
                           player.balances === 0 ? 'balance-zero' : 'balance-negative';
        
        const playerCard = document.createElement('div');
        playerCard.className = 'col-lg-6 col-md-12 mb-3';
        playerCard.innerHTML = `
            <div class="player-card card player-card-animated">
                <div class="card-body">
                    <div class="d-flex justify-content-between align-items-start mb-3">
                        <div>
                            <h6 class="card-title mb-1">
                                <i class="bi bi-person-circle"></i> 
                                Игрок ${player.place}
                            </h6>
                            <span class="currency-badge">${player.currency}</span>
                        </div>
                        <div class="text-end">
                            <div class="balance-amount ${balanceClass}">
                                ${formatCurrency(player.balances, player.currency)}
                            </div>
                        </div>
                    </div>
                    <div class="operation-buttons">
                        <button class="btn btn-success btn-sm" 
                                onclick="openBalanceModal(${appState.selectedDevice.id}, ${player.place})">
                            <i class="bi bi-plus-circle"></i> Операция
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        elements.playersList.appendChild(playerCard);
    });
}

/**
 * Выбор устройства
 */
async function selectDevice(deviceId) {
    // Обновляем активное состояние в списке устройств
    document.querySelectorAll('.device-item').forEach(item => {
        item.classList.remove('active');
    });
    
    const selectedItem = document.querySelector(`[data-device-id="${deviceId}"]`);
    if (selectedItem) {
        selectedItem.classList.add('active');
    }
    
    // Загружаем данные устройства (функция сама управляет отображением)
    await loadDeviceDetails(deviceId);
    
    // Показываем контейнер с игроками с анимацией
    elements.playersContainer.classList.add('players-container-enter');
    elements.selectedDeviceName.textContent = appState.selectedDevice.name;
    
    // Убираем класс анимации после завершения
    setTimeout(() => {
        elements.playersContainer.classList.remove('players-container-enter');
    }, 500);
}

/**
 * Открытие модального окна для операций с балансом
 */
function openBalanceModal(deviceId, placeId) {
    const player = appState.players.find(p => p.place === placeId);
    if (!player) {
        showAlert('Игрок не найден', 'danger');
        return;
    }
    
    elements.modalPlayerName.textContent = `Игрок ${player.place}`;
    elements.modalCurrentBalance.textContent = formatCurrency(player.balances, player.currency);
    
    // Инициализируем пинпад
    elements.pinpadDisplay.value = '0';
    updateOperationButtonsState();
    
    // Сохраняем контекст для операций
    elements.balanceModal._currentPlayer = { deviceId, placeId, player };
    
    elements.balanceModal.show();
}

/**
 * Обработка операций с балансом
 */
async function handleBalanceOperation(operationType) {
    const amount = getPinpadAmount();
    if (!amount || amount <= 0) {
        showAlert('Введите корректную сумму', 'warning');
        return;
    }
    
    const context = elements.balanceModal._currentPlayer;
    if (!context) {
        showAlert('Ошибка: контекст операции потерян', 'danger');
        return;
    }
    
    const delta = operationType === 'deposit' ? amount : -amount;
    
    // Проверяем достаточность средств для снятия
    if (operationType === 'withdraw' && context.player.balances < amount) {
        showAlert('Недостаточно средств на балансе', 'warning');
        return;
    }
    
    try {
        // Показываем индикатор загрузки
        elements.depositBtn.disabled = true;
        elements.withdrawBtn.disabled = true;
        
        await updatePlayerBalance(context.deviceId, context.placeId, delta);
        
        // Очищаем пинпад после успешного выполнения
        clearPinpad();
        
        elements.balanceModal.hide();
        
        const operationText = operationType === 'deposit' ? 'пополнение' : 'снятие';
        showAlert(
            `Успешно выполнено ${operationText} на сумму ${formatCurrency(amount, context.player.currency)}`, 
            'success'
        );
        
    } catch (error) {
        showAlert('Ошибка операции: ' + error.message, 'danger');
        console.error('Balance operation error:', error);
    } finally {
        elements.depositBtn.disabled = false;
        elements.withdrawBtn.disabled = false;
    }
}



/**
 * Показ/скрытие индикатора загрузки
 */
function showLoading(show) {
    appState.isLoading = show;
    elements.loadingSpinner.style.display = show ? 'block' : 'none';
    
    // Отключаем интерактивные элементы во время загрузки
    elements.refreshBtn.disabled = show;
}

/**
 * Показ/скрытие индикатора загрузки для области игроков
 */
function showPlayersLoading(show) {
    if (show) {
        // Скрываем welcome message и показываем контейнер игроков
        elements.welcomeMessage.style.display = 'none';
        elements.playersContainer.style.display = 'block';
        
        // Очищаем список игроков и показываем индикатор загрузки
        elements.playersList.innerHTML = '';
        elements.playersLoadingSpinner.style.display = 'flex';
    } else {
        // Скрываем индикатор загрузки
        elements.playersLoadingSpinner.style.display = 'none';
    }
}

/**
 * Показ уведомлений
 */
function showAlert(message, type = 'info') {
    elements.alertMessage.textContent = message;
    elements.alert.className = `alert alert-${type} alert-dismissible fade show`;
    elements.alertContainer.style.display = 'block';
    
    // Автоматическое скрытие через 5 секунд
    setTimeout(hideAlert, 5000);
}

/**
 * Скрытие уведомлений
 */
function hideAlert() {
    elements.alertContainer.style.display = 'none';
}

/**
 * Добавление цифры в пинпад
 */
function addNumberToPinpad(number) {
    const currentValue = elements.pinpadDisplay.value.replace(/\s/g, ''); // Убираем пробелы
    
    // Ограничиваем максимальное количество цифр (например, 8)
    if (currentValue.length >= 8) {
        return;
    }
    
    const newValue = currentValue === '0' ? number : currentValue + number;
    elements.pinpadDisplay.value = formatPinpadDisplay(newValue);
    
    // Визуальная обратная связь
    elements.pinpadDisplay.style.transform = 'scale(1.02)';
    setTimeout(() => {
        elements.pinpadDisplay.style.transform = 'scale(1)';
    }, 150);
    
    updateOperationButtonsState();
}

/**
 * Очистка пинпада
 */
function clearPinpad() {
    elements.pinpadDisplay.value = '0';
    updateOperationButtonsState();
    
    // Визуальная обратная связь
    elements.pinpadDisplay.style.background = '#ffe6e6';
    setTimeout(() => {
        elements.pinpadDisplay.style.background = '#fff';
    }, 200);
}

/**
 * Удаление последней цифры из пинпада
 */
function backspacePinpad() {
    const currentValue = elements.pinpadDisplay.value.replace(/\s/g, '');
    
    if (currentValue.length <= 1) {
        elements.pinpadDisplay.value = '0';
    } else {
        const newValue = currentValue.slice(0, -1);
        elements.pinpadDisplay.value = formatPinpadDisplay(newValue);
    }
    
    updateOperationButtonsState();
    
    // Визуальная обратная связь
    elements.pinpadDisplay.style.background = '#fff3cd';
    setTimeout(() => {
        elements.pinpadDisplay.style.background = '#fff';
    }, 200);
}

/**
 * Форматирование отображения числа в пинпаде
 */
function formatPinpadDisplay(value) {
    // Добавляем пробелы для читаемости больших чисел
    return value.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/**
 * Обновление состояния кнопок операций
 */
function updateOperationButtonsState() {
    const amount = getPinpadAmount();
    const isValid = amount > 0;
    
    elements.depositBtn.disabled = !isValid;
    elements.withdrawBtn.disabled = !isValid;
    
    if (isValid) {
        elements.depositBtn.classList.remove('disabled');
        elements.withdrawBtn.classList.remove('disabled');
    } else {
        elements.depositBtn.classList.add('disabled');
        elements.withdrawBtn.classList.add('disabled');
    }
}

/**
 * Получение суммы из пинпада как число
 */
function getPinpadAmount() {
    const value = elements.pinpadDisplay.value.replace(/\s/g, '');
    return parseInt(value) || 0;
}

/**
 * Форматирование валюты
 */
function formatCurrency(amount, currency = 'RUB') {
    return new Intl.NumberFormat('ru-RU', {
        style: 'currency',
        currency: currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(amount);
}

/**
 * Экранирование HTML
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * Рендеринг игроков с анимацией обновления
 */
function renderPlayersWithAnimation() {
    // Добавляем класс для плавного исчезновения текущих карточек
    const currentCards = elements.playersList.querySelectorAll('.player-card');
    currentCards.forEach(card => {
        card.style.opacity = '0';
        card.style.transform = 'scale(0.9)';
        card.style.transition = 'all 0.2s ease-out';
    });
    
    // После завершения анимации исчезновения, показываем новые данные
    setTimeout(() => {
        renderPlayers();
    }, 200);
}

// Экспорт функций для глобального доступа
window.selectDevice = selectDevice;
window.openBalanceModal = openBalanceModal;
