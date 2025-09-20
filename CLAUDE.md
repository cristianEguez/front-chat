# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a WebSocket-based chat frontend application (front-chat) that connects to the Milo backend using STOMP protocol over WebSocket. It's a single-page application built with vanilla JavaScript, HTML, and CSS.

## Development Commands

### Start Development Server
```bash
npm start
# or
npm run dev
```
Both commands start an HTTP server on port 3000 with auto-reload enabled (`-c-1` flag disables caching).

### Install Dependencies
```bash
npm install
```

## Architecture

The application follows a modular class-based architecture with three main components:

### Core Classes

1. **ChatClient** (`public/src/chat-client.js`)
   - Handles WebSocket/STOMP connection to `ws://localhost:10000/milo/ws/chat`
   - Manages JWT authentication via `http://localhost:10000/milo/auth/signin`
   - Implements auto-reconnection (5 attempts with exponential backoff)
   - Handles message sending, typing indicators, read receipts, and presence updates

2. **ConversationService** (`public/src/conversation-service.js`)
   - REST API client for conversation management at `http://localhost:10000/milo`
   - Handles conversation creation, user search, and message history
   - Requires JWT token for authentication

3. **ChatApp** (`public/src/app.js`)
   - Main application controller and UI manager
   - Coordinates between ChatClient and ConversationService
   - Handles DOM events and state management
   - Includes debug panel functionality

### WebSocket Protocol

The app uses STOMP over WebSocket with these key endpoints:

**Send Destinations:**
- `/app/conversations/{conversationId}/messages` - Send messages
- `/app/chat/typing/{conversationId}` - Typing indicators
- `/app/chat/read/{conversationId}` - Mark as read
- `/app/chat/delivered/{conversationId}` - Delivery confirmation
- `/app/chat/presence` - Presence updates

**Subscription Topics:**
- `/topic/conversations/{conversationId}/messages` - Receive new messages
- `/queue/conversation/{conversationId}/typing` - Typing notifications
- `/topic/conversation/{conversationId}/read` - Read confirmations
- `/topic/conversation/{conversationId}/status` - Message status updates
- `/queue/delivery` - Delivery confirmations
- `/queue/errors` - Error messages
- `/topic/presence` - User presence updates

## Configuration

### Backend Connection Points
- **REST API:** `http://localhost:10000/milo`
- **WebSocket:** `ws://localhost:10000/milo/conversations/ws`
- **Authentication:** `http://localhost:10000/milo/auth/signin`

To modify these endpoints:
- Edit `chat-client.js:22` and `chat-client.js:57` for WebSocket and auth URLs
- Edit `conversation-service.js:4` for REST API base URL

### Dependencies
- **stompjs**: STOMP protocol implementation
- **sockjs-client**: WebSocket fallback for browser compatibility
- **http-server**: Static file server for development

## File Structure

```
public/
├── index.html          # Main HTML page with chat UI
├── css/styles.css      # All application styles
└── src/
    ├── chat-client.js      # WebSocket/STOMP client
    ├── conversation-service.js # REST API service
    └── app.js              # Main application logic
```

## Key Features

- JWT-based authentication with automatic token handling
- Real-time messaging with WebSocket auto-reconnection
- Typing indicators and message status tracking (sent/delivered/read)
- User presence management
- Responsive design for mobile and desktop
- Debug panel for development and troubleshooting
- Direct and group conversations support

## API Field Conventions

The backend API uses **snake_case** for all field names in requests and responses. The frontend handles this conversion properly:

**Request fields (snake_case):**
- `participant_ids` - Array of user IDs for conversation creation
- `up_to_message_id` - Message ID for read receipts
- `message_id` - Message ID for delivery confirmations

**Response fields (snake_case):**
- `sender_id` - Message sender user ID
- `user_id` - User ID in typing/presence events
- `last_message` - Last message in conversation
- `created_at` → `timestamp` - Timestamp fields

## Development Notes

- The application runs entirely in the browser - no build step required
- All logs are output to browser console for debugging
- Debug panel is available for testing WebSocket connections and API calls
- The app expects the Milo backend to be running on localhost:10000
- JWT tokens are stored in memory (not persisted across browser sessions)