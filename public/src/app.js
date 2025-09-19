class ChatApp {
    constructor() {
        this.chatClient = new ChatClient();
        this.conversationService = null;
        this.currentUser = null;
        this.currentConversationId = null;
        this.conversations = [];
        this.typingUsers = new Map();
        this.typingTimeout = null;
        this.debugLogs = [];
        
        this.initializeEventListeners();
        this.setupChatClientCallbacks();
        this.addLog('App initialized', 'info');
    }

    initializeEventListeners() {
        const loginForm = document.getElementById('login-form');
        const logoutBtn = document.getElementById('logout-btn');
        const messageInput = document.getElementById('message-input');
        const sendBtn = document.getElementById('send-btn');
        const searchUsers = document.getElementById('search-users');
        const newChatBtn = document.getElementById('new-chat-btn');

        // Debug buttons
        const debugLoadConversations = document.getElementById('debug-load-conversations');
        const debugCreateTestConversation = document.getElementById('debug-create-test-conversation');
        const debugTestCurrentUser = document.getElementById('debug-test-current-user');
        const debugTestUsersList = document.getElementById('debug-test-users-list');
        const toggleDebugPanel = document.getElementById('toggle-debug-panel');
        const clearLogs = document.getElementById('clear-logs');
        const closeDebugPanel = document.getElementById('close-debug-panel');

        loginForm.addEventListener('submit', (e) => this.handleLogin(e));
        logoutBtn.addEventListener('click', () => this.handleLogout());
        sendBtn.addEventListener('click', () => this.sendMessage());
        messageInput.addEventListener('keypress', (e) => this.handleMessageKeyPress(e));
        messageInput.addEventListener('input', () => this.handleTyping());
        searchUsers.addEventListener('input', (e) => this.handleUserSearch(e));
        newChatBtn.addEventListener('click', () => this.toggleUsersList());

        // Debug event listeners
        debugLoadConversations.addEventListener('click', () => this.debugLoadConversations());
        debugCreateTestConversation.addEventListener('click', () => this.debugCreateTestConversation());
        debugTestCurrentUser.addEventListener('click', () => this.debugTestCurrentUser());
        debugTestUsersList.addEventListener('click', () => this.debugTestUsersList());
        toggleDebugPanel.addEventListener('click', () => this.toggleDebugPanel());
        clearLogs.addEventListener('click', () => this.clearDebugLogs());
        closeDebugPanel.addEventListener('click', () => this.hideDebugPanel());
    }

    setupChatClientCallbacks() {
        this.chatClient.onMessageReceived = (conversationId, message) => {
            this.handleMessageReceived(conversationId, message);
        };

        this.chatClient.onTypingReceived = (conversationId, typing) => {
            this.handleTypingReceived(conversationId, typing);
        };

        this.chatClient.onReadReceiptReceived = (conversationId, readReceipt) => {
            this.handleReadReceiptReceived(conversationId, readReceipt);
        };

        this.chatClient.onPresenceUpdate = (presenceUpdate) => {
            this.handlePresenceUpdate(presenceUpdate);
        };

        this.chatClient.onConnectionStatusChange = (connected) => {
            this.updateConnectionStatus(connected);
        };
    }

    async handleLogin(e) {
        e.preventDefault();
        
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const loginBtn = document.getElementById('login-btn');
        const errorDiv = document.getElementById('login-error');

        try {
            this.addLog(`Intentando login con email: ${email}`, 'info');
            loginBtn.disabled = true;
            loginBtn.textContent = 'Conectando...';
            errorDiv.classList.add('hidden');

            await this.chatClient.login(email, password);
            this.addLog('Login exitoso, obteniendo token JWT', 'success');
            this.addLog(`Token JWT recibido: ${this.chatClient.jwtToken ? 'SÍ' : 'NO'}`, 'info');
            
            this.conversationService = new ConversationService(this.chatClient.jwtToken);
            this.addLog('Servicio de conversaciones inicializado', 'info');
            
            // Use user data from login response instead of making another API call
            const loginData = await this.chatClient.getLastLoginData();
            this.currentUser = {
                id: loginData.id,
                name: loginData.name,
                email: loginData.email || loginData.user_name,
                userImageUrl: loginData.user_image_url
            };
            this.addLog(`Usuario actual obtenido: ${this.currentUser.email || this.currentUser.name} (ID: ${this.currentUser.id})`, 'success');
            
            this.addLog('Iniciando conexión WebSocket...', 'info');
            await this.chatClient.connect();
            this.addLog('Conexión WebSocket establecida', 'success');
            
            this.addLog('Cargando conversaciones del usuario...', 'info');
            await this.loadConversations();
            
            this.showChatScreen();
            this.updateDebugInfo();
            
        } catch (error) {
            console.error('Login failed:', error);
            this.addLog(`Error de login: ${error.message}`, 'error');
            errorDiv.textContent = 'Error de inicio de sesión. Verifica tus credenciales.';
            errorDiv.classList.remove('hidden');
        } finally {
            loginBtn.disabled = false;
            loginBtn.textContent = 'Iniciar Sesión';
        }
    }

    handleLogout() {
        this.chatClient.disconnect();
        this.showLoginScreen();
        this.resetAppState();
    }

    showLoginScreen() {
        document.getElementById('login-screen').classList.add('active');
        document.getElementById('chat-screen').classList.remove('active');
    }

    showChatScreen() {
        document.getElementById('login-screen').classList.remove('active');
        document.getElementById('chat-screen').classList.add('active');
        
        document.getElementById('current-user-name').textContent = this.currentUser.name || this.currentUser.email;
    }

    resetAppState() {
        this.currentUser = null;
        this.currentConversationId = null;
        this.conversations = [];
        this.conversationService = null;
        
        document.getElementById('email').value = '';
        document.getElementById('password').value = '';
        document.getElementById('login-error').classList.add('hidden');
        document.getElementById('conversations-list').innerHTML = '';
        document.getElementById('conversation-view').classList.add('hidden');
        document.getElementById('no-conversation').classList.remove('hidden');
    }

    async loadConversations() {
        try {
            this.addLog('Cargando conversaciones del usuario...', 'info');
            const response = await this.conversationService.getUserConversations();
            this.conversations = response.data || [];
            this.addLog(`Conversaciones cargadas: ${this.conversations.length}`, 'success');
            
            // Log conversation details
            this.conversations.forEach((conv, index) => {
                const title = this.getConversationTitle(conv);
                this.addLog(`  ${index + 1}. ${title} (ID: ${conv.id}, Tipo: ${conv.type}, Participantes: ${conv.participants.length})`, 'info');
            });
            
            this.renderConversations();
            this.updateDebugInfo();
        } catch (error) {
            console.error('Failed to load conversations:', error);
            this.addLog(`Error cargando conversaciones: ${error.message}`, 'error');
        }
    }

    renderConversations() {
        const conversationsList = document.getElementById('conversations-list');
        conversationsList.innerHTML = '';

        this.conversations.forEach(conversation => {
            const conversationElement = this.createConversationElement(conversation);
            conversationsList.appendChild(conversationElement);
        });
    }

    createConversationElement(conversation) {
        const div = document.createElement('div');
        div.className = 'conversation-item';
        div.dataset.conversationId = conversation.id;
        
        const title = conversation.title || this.getConversationTitle(conversation);
        const lastMessage = conversation.lastMessage;
        const preview = lastMessage ? lastMessage.body : 'No hay mensajes';
        const time = lastMessage ? this.formatTime(lastMessage.createdAt) : '';

        div.innerHTML = `
            <div class="conversation-title">${title}</div>
            <div class="conversation-preview">${preview}</div>
            <div class="conversation-time">${time}</div>
        `;

        div.addEventListener('click', () => this.selectConversation(conversation.id));
        
        return div;
    }

    getConversationTitle(conversation) {
        if (conversation.type === 'DIRECT') {
            const members = conversation.members || [];
            const otherMember = members.find(m => m.user && m.user.id !== this.currentUser.id);
            return otherMember ? otherMember.user.username || otherMember.user.id : 'Usuario';
        }
        return conversation.title || `Grupo ${conversation.id}`;
    }

    async selectConversation(conversationId) {
        try {
            console.log('Seleccionando conversación:', conversationId);
            this.addLog(`Seleccionando conversación: ${conversationId}`, 'info');

            document.querySelectorAll('.conversation-item').forEach(item => {
                item.classList.remove('active');
            });

            document.querySelector(`[data-conversation-id="${conversationId}"]`).classList.add('active');

            this.currentConversationId = conversationId;

            this.chatClient.subscribeToConversation(conversationId);

            await this.loadConversationMessages(conversationId);

            this.showConversationView();

            const messageInput = document.getElementById('message-input');
            const sendBtn = document.getElementById('send-btn');
            const inputContainer = document.querySelector('.message-input-container');

            if (messageInput && sendBtn) {
                messageInput.disabled = false;
                sendBtn.disabled = false;
                this.addLog('Input de mensaje habilitado', 'success');

                // Debug: verificar visibilidad paso a paso
                this.addLog(`Input encontrado: ${messageInput ? 'SÍ' : 'NO'}`, 'info');
                this.addLog(`Container encontrado: ${inputContainer ? 'SÍ' : 'NO'}`, 'info');
                this.addLog(`Input visible: ${messageInput.offsetHeight > 0 ? 'SÍ' : 'NO'}`, 'info');

                this.addLog('Paso 1: Verificando container...', 'info');
                if (inputContainer) {
                    try {
                        const rect = inputContainer.getBoundingClientRect();
                        this.addLog(`Container posición: top=${rect.top}, left=${rect.left}, width=${rect.width}, height=${rect.height}`, 'info');

                        const computedStyle = getComputedStyle(inputContainer);
                        this.addLog(`Container display: ${computedStyle.display}`, 'info');
                        this.addLog(`Container visibility: ${computedStyle.visibility}`, 'info');
                    } catch (error) {
                        this.addLog(`ERROR en container: ${error.message}`, 'error');
                    }
                }

                this.addLog('Paso 2: Verificando input...', 'info');
                if (messageInput) {
                    try {
                        const rect = messageInput.getBoundingClientRect();
                        this.addLog(`Input posición: top=${rect.top}, left=${rect.left}, width=${rect.width}, height=${rect.height}`, 'info');
                    } catch (error) {
                        this.addLog(`ERROR en input: ${error.message}`, 'error');
                    }
                }

                // Hacer el input más visible temporalmente con estilos muy agresivos
                if (inputContainer) {
                    inputContainer.style.backgroundColor = '#ffeb3b !important';
                    inputContainer.style.border = '5px solid red !important';
                    inputContainer.style.minHeight = '80px !important';
                    inputContainer.style.position = 'fixed !important';
                    inputContainer.style.bottom = '0px !important';
                    inputContainer.style.left = '300px !important';
                    inputContainer.style.right = '0px !important';
                    inputContainer.style.zIndex = '9999 !important';
                    inputContainer.style.display = 'flex !important';
                    inputContainer.style.visibility = 'visible !important';
                }

                if (messageInput) {
                    messageInput.style.backgroundColor = 'white !important';
                    messageInput.style.border = '2px solid blue !important';
                    messageInput.style.fontSize = '16px !important';
                    messageInput.style.padding = '10px !important';
                }

                // Como backup, crear un input alternativo visible
                const backupInput = document.createElement('div');
                backupInput.innerHTML = `
                    <div style="position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
                         background: red; color: white; padding: 20px; z-index: 10000; font-size: 20px;">
                        BACKUP INPUT CONTAINER - Si ves esto, el input original tiene problemas
                        <input type="text" placeholder="Backup input" style="margin: 10px; padding: 10px; font-size: 16px;">
                    </div>
                `;
                document.body.appendChild(backupInput);
                this.addLog('Backup input creado en el centro de la pantalla', 'warning');
            } else {
                this.addLog('ERROR: No se encontraron elementos del input', 'error');
            }

        } catch (error) {
            console.error('Failed to select conversation:', error);
            this.addLog(`Error al seleccionar conversación: ${error.message}`, 'error');
        }
    }

    async loadConversationMessages(conversationId) {
        try {
            console.log('Loading messages for conversation:', conversationId);

            const conversation = this.conversations.find(c => c.id === conversationId);
            if (conversation) {
                document.getElementById('conversation-title').textContent = this.getConversationTitle(conversation);
                const members = conversation.members || [];
                document.getElementById('participants-info').textContent =
                    `${members.length} participantes`;
            }

            const response = await this.conversationService.getConversationMessages(conversationId);
            console.log('Messages response:', response);

            const messages = response.items || response.data || [];
            console.log('Messages to render:', messages);

            this.renderMessages(messages);
            this.scrollToBottom();

        } catch (error) {
            console.error('Failed to load messages:', error);
        }
    }

    showConversationView() {
        console.log('Mostrando vista de conversación');
        this.addLog('Mostrando vista de conversación y habilitando input', 'info');
        document.getElementById('no-conversation').classList.add('hidden');
        document.getElementById('conversation-view').classList.remove('hidden');
    }

    renderMessages(messages) {
        const messagesContainer = document.getElementById('messages-container');
        messagesContainer.innerHTML = '';

        messages.forEach(message => {
            const messageElement = this.createMessageElement(message);
            messagesContainer.appendChild(messageElement);
        });
    }

    createMessageElement(message) {
        const div = document.createElement('div');
        div.className = `message ${message.senderId === this.currentUser.id ? 'own' : 'other'}`;
        div.dataset.messageId = message.id;

        const senderName = message.senderId === this.currentUser.id ? 'Tú' : this.getSenderName(message.senderId);

        if (message.senderId !== this.currentUser.id) {
            const senderDiv = document.createElement('div');
            senderDiv.className = 'message-sender';
            senderDiv.textContent = senderName;
            div.appendChild(senderDiv);
        }

        const bubble = document.createElement('div');
        bubble.className = 'message-bubble';
        bubble.textContent = message.body;

        const info = document.createElement('div');
        info.className = 'message-info';

        const time = this.formatTime(message.createdAt);

        info.innerHTML = `<span>${time}</span>`;

        div.appendChild(bubble);
        div.appendChild(info);

        return div;
    }

    getSenderName(senderId) {
        if (!this.currentConversationId) return 'Usuario';

        const conversation = this.conversations.find(c => c.id === this.currentConversationId);
        if (conversation) {
            const members = conversation.members || [];
            const member = members.find(m => m.user && m.user.id === senderId);
            return member ? member.user.username || member.user.id : 'Usuario';
        }
        return 'Usuario';
    }

    handleMessageReceived(conversationId, message) {
        this.addLog(`Mensaje recibido en conversación ${conversationId}: "${message.body}" de usuario ${message.senderId}`, 'info');
        
        if (conversationId === this.currentConversationId) {
            const messageElement = this.createMessageElement(message);
            document.getElementById('messages-container').appendChild(messageElement);
            this.scrollToBottom();
        }
        
        this.updateConversationPreview(conversationId, message);
    }

    updateConversationPreview(conversationId, message) {
        const conversationElement = document.querySelector(`[data-conversation-id="${conversationId}"]`);
        if (conversationElement) {
            const preview = conversationElement.querySelector('.conversation-preview');
            const time = conversationElement.querySelector('.conversation-time');
            
            if (preview) preview.textContent = message.body;
            if (time) time.textContent = this.formatTime(message.createdAt);
        }
    }

    handleTypingReceived(conversationId, typing) {
        if (conversationId !== this.currentConversationId) return;

        const typingIndicator = document.getElementById('typing-indicator');
        const typingSpan = typingIndicator.querySelector('span');

        if (typing.typing) {
            this.typingUsers.set(typing.userId, this.getSenderName(typing.userId));
        } else {
            this.typingUsers.delete(typing.userId);
        }

        if (this.typingUsers.size > 0) {
            const names = Array.from(this.typingUsers.values());
            typingSpan.textContent = `${names.join(', ')} está escribiendo...`;
            typingIndicator.classList.remove('hidden');
        } else {
            typingIndicator.classList.add('hidden');
        }
    }

    handleReadReceiptReceived(conversationId, readReceipt) {
        console.log('Read receipt received:', readReceipt);
    }

    handlePresenceUpdate(presenceUpdate) {
        console.log('Presence update:', presenceUpdate);
    }

    updateConnectionStatus(connected) {
        const statusIndicator = document.getElementById('connection-status');
        if (connected) {
            statusIndicator.classList.remove('offline');
            statusIndicator.classList.add('online');
            this.addLog('WebSocket conectado', 'success');
        } else {
            statusIndicator.classList.remove('online');
            statusIndicator.classList.add('offline');
            this.addLog('WebSocket desconectado', 'warning');
        }
    }

    handleMessageKeyPress(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            this.sendMessage();
        }
    }

    sendMessage() {
        const messageInput = document.getElementById('message-input');
        const text = messageInput.value.trim();

        if (text && this.currentConversationId) {
            try {
                this.addLog(`Enviando mensaje: "${text}" a conversación ${this.currentConversationId}`, 'info');
                this.chatClient.sendMessage(this.currentConversationId, text);
                messageInput.value = '';
                this.chatClient.stopTyping(this.currentConversationId);
            } catch (error) {
                console.error('Failed to send message:', error);
                this.addLog(`Error enviando mensaje: ${error.message}`, 'error');
            }
        } else {
            this.addLog('Intento de enviar mensaje fallido: texto vacío o sin conversación seleccionada', 'warning');
        }
    }

    handleTyping() {
        if (!this.currentConversationId) return;

        this.chatClient.startTyping(this.currentConversationId);

        clearTimeout(this.typingTimeout);
        this.typingTimeout = setTimeout(() => {
            this.chatClient.stopTyping(this.currentConversationId);
        }, 2000);
    }

    async handleUserSearch(e) {
        const query = e.target.value.trim();

        if (query.length > 0) {
            try {
                const response = await this.conversationService.getUsers(query);
                console.log('Users search response:', response);
                console.log('Users data:', response.data);
                this.renderUsersList(response.data || []);
                this.showUsersList();
            } catch (error) {
                console.error('Failed to search users:', error);
            }
        } else {
            this.hideUsersList();
        }
    }

    renderUsersList(users) {
        const usersList = document.getElementById('users-list');
        usersList.innerHTML = '';

        console.log('Rendering users list with', users.length, 'users');
        console.log('Current user ID:', this.currentUser?.id);

        users.forEach(user => {
            console.log('Processing user:', user);
            if (user.id !== this.currentUser.id) {
                const userElement = this.createUserElement(user);
                usersList.appendChild(userElement);
                console.log('Added user element for:', user.name || user.email);
            } else {
                console.log('Skipping current user:', user.name || user.email);
            }
        });

        console.log('Final users list HTML:', usersList.innerHTML);
    }

    createUserElement(user) {
        const div = document.createElement('div');
        div.className = 'user-item';
        div.innerHTML = `
            <div class="conversation-title">${user.name || user.username || user.email}</div>
            <div class="conversation-preview">Hacer clic para iniciar chat</div>
        `;

        div.addEventListener('click', () => this.startDirectConversation(user));

        return div;
    }

    async startDirectConversation(user) {
        try {
            const conversation = await this.conversationService.createConversation([user.id]);
            this.conversations.unshift(conversation);
            this.renderConversations();
            this.selectConversation(conversation.id);
            this.hideUsersList();
            document.getElementById('search-users').value = '';
        } catch (error) {
            console.error('Failed to create conversation:', error);
        }
    }

    toggleUsersList() {
        const usersList = document.getElementById('users-list');
        const conversationsList = document.getElementById('conversations-list');
        
        if (usersList.classList.contains('hidden')) {
            this.showUsersList();
        } else {
            this.hideUsersList();
        }
    }

    showUsersList() {
        document.getElementById('users-list').classList.remove('hidden');
        document.getElementById('conversations-list').classList.add('hidden');
    }

    hideUsersList() {
        document.getElementById('users-list').classList.add('hidden');
        document.getElementById('conversations-list').classList.remove('hidden');
    }

    scrollToBottom() {
        const messagesContainer = document.getElementById('messages-container');
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    formatTime(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        
        if (date.toDateString() === now.toDateString()) {
            return date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
        } else {
            return date.toLocaleDateString('es-ES');
        }
    }

    // Debug Methods
    addLog(message, type = 'info') {
        const timestamp = new Date().toLocaleTimeString();
        const logEntry = {
            message,
            type,
            timestamp
        };
        
        this.debugLogs.push(logEntry);
        console.log(`[${type.toUpperCase()}] ${timestamp}: ${message}`);
        
        // Keep only last 100 logs
        if (this.debugLogs.length > 100) {
            this.debugLogs = this.debugLogs.slice(-100);
        }
        
        this.updateDebugPanel();
    }

    updateDebugPanel() {
        const debugLogsContainer = document.getElementById('debug-logs');
        if (!debugLogsContainer) return;

        debugLogsContainer.innerHTML = '';
        
        this.debugLogs.forEach(log => {
            const logDiv = document.createElement('div');
            logDiv.className = `log-entry ${log.type}`;
            logDiv.innerHTML = `
                <span class="log-timestamp">[${log.timestamp}]</span> ${log.message}
            `;
            debugLogsContainer.appendChild(logDiv);
        });
        
        // Auto scroll to bottom
        debugLogsContainer.scrollTop = debugLogsContainer.scrollHeight;
    }

    updateDebugInfo() {
        const userIdSpan = document.getElementById('debug-user-id');
        const tokenSpan = document.getElementById('debug-token');
        const conversationsCountSpan = document.getElementById('debug-conversations-count');

        if (userIdSpan) {
            userIdSpan.textContent = this.currentUser ? 
                `${this.currentUser.id} (${this.currentUser.email})` : 'No logueado';
        }
        
        if (tokenSpan) {
            tokenSpan.textContent = this.chatClient.jwtToken ? 
                this.chatClient.jwtToken.substring(0, 20) + '...' : 'No disponible';
        }
        
        if (conversationsCountSpan) {
            conversationsCountSpan.textContent = this.conversations.length;
        }
    }

    async debugLoadConversations() {
        this.addLog('Debug: Cargando conversaciones...', 'info');
        try {
            await this.loadConversations();
            this.addLog(`Debug: ${this.conversations.length} conversaciones cargadas`, 'success');
            this.updateDebugInfo();
        } catch (error) {
            this.addLog(`Debug: Error cargando conversaciones: ${error.message}`, 'error');
        }
    }

    async debugCreateTestConversation() {
        if (!this.conversationService) {
            this.addLog('Debug: No hay servicio de conversaciones disponible', 'error');
            return;
        }

        try {
            this.addLog('Debug: Buscando otros usuarios...', 'info');
            const response = await this.conversationService.getUsers('', 0, 10);
            const users = response.data || [];
            
            this.addLog(`Debug: Encontrados ${users.length} usuarios`, 'info');
            
            const otherUsers = users.filter(user => user.id !== this.currentUser.id);
            
            if (otherUsers.length === 0) {
                this.addLog('Debug: No hay otros usuarios disponibles para crear conversación', 'warning');
                return;
            }

            const targetUser = otherUsers[0];
            this.addLog(`Debug: Creando conversación con usuario ${targetUser.email}...`, 'info');
            
            const conversation = await this.conversationService.createConversation([targetUser.id]);
            this.addLog(`Debug: Conversación creada con ID: ${conversation.id}`, 'success');
            
            this.conversations.unshift(conversation);
            this.renderConversations();
            this.updateDebugInfo();
            
        } catch (error) {
            this.addLog(`Debug: Error creando conversación de test: ${error.message}`, 'error');
        }
    }

    toggleDebugPanel() {
        const debugPanel = document.getElementById('debug-panel');
        if (debugPanel.classList.contains('hidden')) {
            this.showDebugPanel();
        } else {
            this.hideDebugPanel();
        }
    }

    showDebugPanel() {
        document.getElementById('debug-panel').classList.remove('hidden');
        this.updateDebugPanel();
    }

    hideDebugPanel() {
        document.getElementById('debug-panel').classList.add('hidden');
    }

    clearDebugLogs() {
        this.debugLogs = [];
        this.updateDebugPanel();
        this.addLog('Debug logs cleared', 'info');
    }

    async debugTestCurrentUser() {
        if (!this.currentUser) {
            this.addLog('Debug: No hay usuario actual disponible', 'error');
            return;
        }

        try {
            this.addLog('Debug: Mostrando datos del usuario actual...', 'info');
            this.addLog(`Debug: Usuario actual: ${JSON.stringify(this.currentUser, null, 2)}`, 'success');
        } catch (error) {
            this.addLog(`Debug: Error mostrando usuario actual: ${error.message}`, 'error');
        }
    }

    async debugTestUsersList() {
        if (!this.conversationService) {
            this.addLog('Debug: No hay servicio de conversaciones disponible', 'error');
            return;
        }

        try {
            this.addLog('Debug: Testeando endpoint /users...', 'info');
            const response = await this.conversationService.getUsers('', 0, 10);
            this.addLog(`Debug: Lista de usuarios obtenida: ${JSON.stringify(response)}`, 'success');
        } catch (error) {
            this.addLog(`Debug: Error obteniendo lista de usuarios: ${error.message}`, 'error');
        }
    }
}

const app = new ChatApp();