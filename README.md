# Front-Chat - Milo WebSocket Chat Frontend

Una aplicación de chat en tiempo real que se conecta al backend de Milo usando WebSocket y protocolo STOMP.

## Características

- ✅ Autenticación JWT
- ✅ Chat en tiempo real con WebSocket/STOMP
- ✅ Indicadores de escritura
- ✅ Estados de mensaje (enviado, entregado, leído)
- ✅ Gestión de presencia de usuarios
- ✅ Interfaz responsive
- ✅ Reconexión automática
- ✅ Búsqueda de usuarios
- ✅ Conversaciones directas y grupales

## Estructura del Proyecto

```
front-chat/
├── public/
│   ├── index.html          # Página principal
│   ├── css/
│   │   └── styles.css      # Estilos CSS
│   └── src/
│       ├── chat-client.js  # Cliente WebSocket/STOMP
│       ├── conversation-service.js # Servicio API REST
│       └── app.js          # Lógica principal de la app
├── package.json
└── README.md
```

## Instalación

1. **Clonar el proyecto:**
   ```bash
   cd front-chat
   ```

2. **Instalar dependencias:**
   ```bash
   npm install
   ```

3. **Verificar que el backend esté ejecutándose:**
   - Backend debe estar en `http://localhost:10000`
   - WebSocket endpoints disponibles en:
     - `ws://localhost:10000/ws/chat` (con SockJS)
     - `ws://localhost:10000/ws/chat-native` (nativo)

## Uso

1. **Iniciar el servidor de desarrollo:**
   ```bash
   npm start
   ```
   
   Esto abrirá la aplicación en `http://localhost:3000`

2. **Iniciar sesión:**
   - Usar credenciales válidas del backend Milo
   - La app obtendrá automáticamente el JWT token

3. **Usar el chat:**
   - Seleccionar conversaciones existentes
   - Buscar usuarios para iniciar nuevos chats
   - Enviar mensajes en tiempo real
   - Ver indicadores de escritura y estados

## Configuración

### Endpoints del Backend

La aplicación está configurada para conectarse a:

- **API REST:** `http://localhost:10000/milo`
- **WebSocket:** `ws://localhost:10000/milo/ws/chat`
- **Auth:** `http://localhost:10000/milo/auth/signin`

Para cambiar estos endpoints, editar los archivos:
- `public/src/chat-client.js` (líneas 21 y 52)
- `public/src/conversation-service.js` (línea 4)

### Dependencias

- **stompjs**: Protocolo STOMP sobre WebSocket
- **sockjs-client**: Fallback para navegadores sin soporte WebSocket nativo
- **http-server**: Servidor estático para desarrollo

## API WebSocket

La aplicación implementa los siguientes endpoints STOMP:

### Envío de mensajes:
- `/app/chat/send/{conversationId}` - Enviar mensaje
- `/app/chat/typing/{conversationId}` - Indicador de escritura
- `/app/chat/read/{conversationId}` - Marcar como leído
- `/app/chat/delivered/{conversationId}` - Confirmar entrega
- `/app/chat/presence` - Actualizar presencia

### Suscripciones:
- `/topic/conversation/{conversationId}/messages` - Nuevos mensajes
- `/user/queue/conversation/{conversationId}/typing` - Indicadores de escritura
- `/topic/conversation/{conversationId}/read` - Confirmaciones de lectura
- `/topic/conversation/{conversationId}/status` - Estados de mensaje
- `/user/queue/delivery` - Confirmaciones de entrega
- `/user/queue/errors` - Errores
- `/topic/presence` - Actualizaciones de presencia

## Desarrollo

### Estructura de Clases

**ChatClient**: Maneja la conexión WebSocket y protocolo STOMP
- Autenticación JWT
- Conexión y reconexión automática
- Suscripciones a topics
- Envío de mensajes y eventos

**ConversationService**: Maneja las llamadas a la API REST
- Gestión de conversaciones
- Búsqueda de usuarios
- Carga de mensajes históricos

**ChatApp**: Controlador principal de la aplicación
- Manejo de eventos de UI
- Renderizado de componentes
- Gestión de estado

### Personalización

Para personalizar la interfaz:
1. Editar `css/styles.css` para cambiar estilos
2. Modificar `public/index.html` para la estructura HTML
3. Actualizar `src/app.js` para la lógica de UI

### Debugging

La aplicación incluye logs detallados en consola:
- Eventos WebSocket/STOMP
- Estados de conexión
- Mensajes recibidos/enviados
- Errores y reconexiones

## Características Técnicas

- **Reconexión Automática**: Hasta 5 intentos con backoff exponencial
- **Gestión de Estado**: Estado local para conversaciones y mensajes
- **Responsive Design**: Funciona en móviles y desktop
- **Indicadores Visuales**: Estados de conexión, escritura, y mensaje
- **Optimización**: Auto-scroll, lazy loading, y gestión eficiente de suscripciones

## Solución de Problemas

### Error de conexión WebSocket:
1. Verificar que el backend esté ejecutándose
2. Comprobar la configuración de CORS en el backend
3. Revisar que el JWT token sea válido

### Mensajes no se envían:
1. Verificar estado de conexión (indicador en UI)
2. Comprobar permisos de la conversación
3. Revisar logs de consola para errores

### Problemas de autenticación:
1. Verificar credenciales
2. Comprobar que el endpoint de login sea correcto
3. Revisar que el token JWT no haya expirado

## Compatibilidad

- **Navegadores**: Chrome 60+, Firefox 55+, Safari 12+, Edge 79+
- **Móviles**: iOS Safari 12+, Chrome Mobile 60+
- **Protocolo**: WebSocket con fallback SockJS
- **Autenticación**: JWT Bearer Token