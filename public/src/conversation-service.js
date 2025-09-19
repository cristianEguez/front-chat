class ConversationService {
    constructor(jwtToken) {
        this.jwtToken = jwtToken;
        this.baseURL = 'http://localhost:10000/milo';
    }

    async createConversation(participantIds, title = null) {
        try {
            const requestBody = {
                type: participantIds.length === 1 ? 'DIRECT' : 'GROUP',
                participant_ids: participantIds,
                title: title
            };

            console.log('Creating conversation with body:', requestBody);

            const response = await fetch(`${this.baseURL}/chat/conversations`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + this.jwtToken
                },
                body: JSON.stringify(requestBody)
            });

            if (response.ok) {
                const conversation = await response.json();
                return conversation;
            } else {
                throw new Error('Failed to create conversation');
            }
        } catch (error) {
            console.error('Create conversation error:', error);
            throw error;
        }
    }

    async getUserConversations(page = 0, limit = 20) {
        try {
            console.log('Fetching conversations with JWT:', this.jwtToken ? 'Present' : 'Missing');
            const response = await fetch(`${this.baseURL}/chat/conversations?page=${page}&limit=${limit}`, {
                headers: {
                    'Authorization': 'Bearer ' + this.jwtToken
                }
            });

            console.log('Conversations response status:', response.status);
            
            if (response.ok) {
                const data = await response.json();
                console.log('Conversations data received:', data);
                return data;
            } else {
                const errorText = await response.text();
                console.error('Failed to get conversations:', response.status, errorText);
                throw new Error(`Failed to get conversations: ${response.status} - ${errorText}`);
            }
        } catch (error) {
            console.error('Get conversations error:', error);
            throw error;
        }
    }

    async getConversationMessages(conversationId, page = 0, limit = 50) {
        try {
            const response = await fetch(`${this.baseURL}/chat/conversations/${conversationId}/messages?page=${page}&limit=${limit}`, {
                headers: {
                    'Authorization': 'Bearer ' + this.jwtToken
                }
            });

            if (response.ok) {
                return await response.json();
            } else {
                throw new Error('Failed to get conversation messages');
            }
        } catch (error) {
            console.error('Get conversation messages error:', error);
            throw error;
        }
    }

    async getUsers(search = '', page = 0, limit = 20) {
        try {
            // Backend expects username and flow parameters
            if (!search || search.length < 3) {
                return { data: [] }; // Return empty result for searches less than 3 chars
            }
            
            const queryParams = new URLSearchParams({
                username: search,
                flow: 'SEARCH' // or whatever flow is appropriate
            });

            console.log(`Searching users: ${this.baseURL}/users?${queryParams}`);
            const response = await fetch(`${this.baseURL}/users?${queryParams}`, {
                headers: {
                    'Authorization': 'Bearer ' + this.jwtToken
                }
            });

            console.log('Users search response status:', response.status);
            if (response.ok) {
                const data = await response.json();
                console.log('Users search data received:', data);
                // Transform the response to match expected format
                return { data: data.users || [] };
            } else {
                const errorText = await response.text();
                console.error('Failed to search users:', response.status, errorText);
                throw new Error(`Failed to get users: ${response.status} - ${errorText}`);
            }
        } catch (error) {
            console.error('Get users error:', error);
            throw error;
        }
    }

    // getCurrentUser method removed - we now use login response data directly
}