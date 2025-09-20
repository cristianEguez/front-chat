class ChatClient {
    constructor() {
        this.jwtToken = null;
        this.stompClient = null;
        this.conversations = new Map();
        this.subscriptions = new Map();
        this.isConnected = false;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 1000;
        this.lastLoginData = null;
        
        this.onMessageReceived = null;
        this.onTypingReceived = null;
        this.onReadReceiptReceived = null;
        this.onPresenceUpdate = null;
        this.onConnectionStatusChange = null;
    }

    async login(email, password) {
        try {
            const response = await fetch('http://localhost:10000/milo/auth/signin', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email, password })
            });

            if (response.ok) {
                const data = await response.json();
                console.log('Login response data:', JSON.stringify(data, null, 2));
                console.log('GG Login successful, JWT received:', data.jwt ? 'Yes' : 'No');
                this.jwtToken = data.jwt || data.accessToken || data.token || data.access_token;
                this.lastLoginData = data;
                console.log('Login successful, JWT received:', this.jwtToken ? 'Yes' : 'No');
                return data;
            } else {
                const errorText = await response.text();
                console.error('Login failed with status:', response.status, 'Response:', errorText);
                throw new Error(`Login failed: ${response.status} - ${errorText}`);
            }
        } catch (error) {
            console.error('Login error:', error);
            throw error;
        }
    }

    async connect() {
        if (!this.jwtToken) {
            throw new Error('JWT token required. Please login first.');
        }

        return new Promise((resolve, reject) => {
            try {
                console.log('Attempting WebSocket connection with JWT token');
                const socket = new SockJS('http://localhost:10000/milo/conversations/ws?token=' + encodeURIComponent(this.jwtToken));
                this.stompClient = Stomp.over(socket);
                
                this.stompClient.debug = (msg) => console.log('[STOMP]', msg);
                
                this.stompClient.connect({}, 
                    (frame) => {
                        console.log('Connected to chat WebSocket');
                        this.isConnected = true;
                        this.reconnectAttempts = 0;
                        
                        this._setupGlobalSubscriptions();
                        this.updatePresence('ONLINE');
                        
                        if (this.onConnectionStatusChange) {
                            this.onConnectionStatusChange(true);
                        }
                        
                        resolve(this.stompClient);
                    },
                    (error) => {
                        console.error('WebSocket connection error:', error);
                        this.isConnected = false;
                        
                        if (this.onConnectionStatusChange) {
                            this.onConnectionStatusChange(false);
                        }
                        
                        this._attemptReconnect();
                        reject(error);
                    }
                );
                
                socket.onclose = () => {
                    this.isConnected = false;
                    if (this.onConnectionStatusChange) {
                        this.onConnectionStatusChange(false);
                    }
                    this._attemptReconnect();
                };
                
            } catch (error) {
                reject(error);
            }
        });
    }

    _attemptReconnect() {
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++;
            console.log(`Reconnection attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts}`);
            
            setTimeout(() => {
                this.connect().catch(console.error);
            }, this.reconnectDelay * this.reconnectAttempts);
        } else {
            console.error('Max reconnection attempts reached');
        }
    }

    _setupGlobalSubscriptions() {
        this.stompClient.subscribe('/queue/delivery', (message) => {
            const delivery = JSON.parse(message.body);
            console.log('Message delivered:', delivery);
        });

        this.stompClient.subscribe('/queue/errors', (message) => {
            const error = JSON.parse(message.body);
            console.error('Chat error:', error);
        });

        this.stompClient.subscribe('/topic/presence', (message) => {
            const presenceUpdate = JSON.parse(message.body);
            console.log(`User ${presenceUpdate.user_id} is now ${presenceUpdate.status}`);
            
            if (this.onPresenceUpdate) {
                this.onPresenceUpdate(presenceUpdate);
            }
        });
    }

    subscribeToConversation(conversationId) {
        if (this.subscriptions.has(conversationId)) {
            return;
        }

        const messagesSub = this.stompClient.subscribe(
            `/topic/conversations/${conversationId}/messages`,
            (message) => {
                console.log('Message received:', message);
                const msg = JSON.parse(message.body);
                this._handleMessageReceived(conversationId, msg);
            }
        );

        const typingSub = this.stompClient.subscribe(
            `/queue/conversation/${conversationId}/typing`,
            (message) => {
                const typing = JSON.parse(message.body);
                this._handleTypingReceived(conversationId, typing);
            }
        );

        const readSub = this.stompClient.subscribe(
            `/topic/conversation/${conversationId}/read`,
            (message) => {
                const readReceipt = JSON.parse(message.body);
                this._handleReadReceiptReceived(conversationId, readReceipt);
            }
        );

        const statusSub = this.stompClient.subscribe(
            `/topic/conversation/${conversationId}/status`,
            (message) => {
                const statusUpdate = JSON.parse(message.body);
                console.log('Message status update:', statusUpdate);
            }
        );

        this.subscriptions.set(conversationId, [messagesSub, typingSub, readSub, statusSub]);

        if (!this.conversations.has(conversationId)) {
            this.conversations.set(conversationId, []);
        }
    }

    unsubscribeFromConversation(conversationId) {
        const subs = this.subscriptions.get(conversationId);
        if (subs) {
            subs.forEach(sub => sub.unsubscribe());
            this.subscriptions.delete(conversationId);
        }
    }

    sendMessage(conversationId, text, type = 'TEXT') {
        if (!this.stompClient || !this.isConnected) {
            throw new Error('Not connected to chat');
        }

        const message = {
            content: text,
            type: type
        };

        this.stompClient.send(`/app/conversations/${conversationId}/messages`, {}, JSON.stringify(message));
    }

    startTyping(conversationId) {
        if (!this.stompClient || !this.isConnected) return;
        
        this.stompClient.send(`/app/chat/typing/${conversationId}`, {}, JSON.stringify({
            typing: true
        }));
    }

    stopTyping(conversationId) {
        if (!this.stompClient || !this.isConnected) return;
        
        this.stompClient.send(`/app/chat/typing/${conversationId}`, {}, JSON.stringify({
            typing: false
        }));
    }

    markAsRead(conversationId, upToMessageId) {
        if (!this.stompClient || !this.isConnected) return;

        if (!upToMessageId) {
            console.warn('Cannot mark as read: upToMessageId is null or undefined');
            return;
        }

        console.log(`[DEBUG] markAsRead called with:`, {
            conversationId,
            upToMessageId,
            upToMessageIdType: typeof upToMessageId
        });

        const payload = {
            up_to_message_id: upToMessageId
        };

        console.log(`[DEBUG] Sending markAsRead payload:`, payload);
        console.log(`[DEBUG] Payload JSON:`, JSON.stringify(payload));

        this.stompClient.send(`/app/chat/read/${conversationId}`, {}, JSON.stringify(payload));
    }

    markAsDelivered(conversationId, messageId) {
        if (!this.stompClient || !this.isConnected) return;

        console.log(`[DEBUG] markAsDelivered called with:`, {
            conversationId,
            messageId,
            messageIdType: typeof messageId
        });

        const payload = {
            message_id: messageId
        };

        console.log(`[DEBUG] Sending markAsDelivered payload:`, payload);

        this.stompClient.send(`/app/chat/delivered/${conversationId}`, {}, JSON.stringify(payload));
    }

    updatePresence(status) {
        if (!this.stompClient || !this.isConnected) return;
        
        this.stompClient.send('/app/chat/presence', {}, JSON.stringify({
            status: status
        }));
    }

    _handleMessageReceived(conversationId, message) {
        const messages = this.conversations.get(conversationId) || [];
        messages.push(message);
        this.conversations.set(conversationId, messages);

        console.log(`New message in ${conversationId}:`, message.content);
        console.log(`Message object:`, message);
        console.log(`Message ID:`, message.id);

        if (message.id) {
            console.log(`[DEBUG] Message sender: ${message.sender_id}, Current user: ${this.lastLoginData?.id}`);

            // Solo marcar como entregado y leído si NO es nuestro propio mensaje
            if (message.sender_id !== this.lastLoginData?.id) {
                console.log('Message is from another user, marking as delivered/read');
                this.markAsDelivered(conversationId, message.id);

                // Aumentar el delay para dar tiempo al backend a persistir el mensaje
                setTimeout(() => {
                    this.markAsRead(conversationId, message.id);
                }, 3000);
            } else {
                console.log('Skipping delivery/read receipts for own message');
            }
        } else {
            console.warn('Message received without ID, skipping delivery and read receipts');
        }

        if (this.onMessageReceived) {
            this.onMessageReceived(conversationId, message);
        }
    }

    _handleTypingReceived(conversationId, typing) {
        console.log(`User ${typing.user_id} is ${typing.typing ? 'typing' : 'stopped typing'} in ${conversationId}`);
        
        if (this.onTypingReceived) {
            this.onTypingReceived(conversationId, typing);
        }
    }

    _handleReadReceiptReceived(conversationId, readReceipt) {
        console.log(`User ${readReceipt.user_id} read up to message ${readReceipt.up_to_message_id}`);
        
        if (this.onReadReceiptReceived) {
            this.onReadReceiptReceived(conversationId, readReceipt);
        }
    }

    getConversationMessages(conversationId) {
        return this.conversations.get(conversationId) || [];
    }

    disconnect() {
        if (this.stompClient) {
            this.updatePresence('OFFLINE');
            this.stompClient.disconnect();
            this.isConnected = false;
            
            if (this.onConnectionStatusChange) {
                this.onConnectionStatusChange(false);
            }
        }
    }

    getLastLoginData() {
        return this.lastLoginData;
    }
}