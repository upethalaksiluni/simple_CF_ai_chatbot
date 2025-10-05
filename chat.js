// DOM Elements
const chatBox = document.getElementById('chatbox');
const userInput = document.getElementById('userInput');
const sendBtn = document.getElementById('sendBtn');
const clearBtn = document.getElementById('clearBtn');
const typingIndicator = document.getElementById('typingIndicator');
const charCount = document.getElementById('charCount');
const statusText = document.getElementById('statusText');

// Session management
let sessionId = localStorage.getItem('sessionId') || generateSessionId();
localStorage.setItem('sessionId', sessionId);

// Load chat history
loadChatHistory();

// Event Listeners
sendBtn.addEventListener('click', sendMessage);
clearBtn.addEventListener('click', clearChat);

userInput.addEventListener('input', () => {
    const length = userInput.value.length;
    charCount.textContent = `${length}/1000`;
    sendBtn.disabled = length === 0;
    
    // Auto-resize textarea
    userInput.style.height = 'auto';
    userInput.style.height = userInput.scrollHeight + 'px';
});

userInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (userInput.value.trim()) {
            sendMessage();
        }
    }
});

// Functions
function generateSessionId() {
    return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

function getCurrentTime() {
    const now = new Date();
    return now.toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit' 
    });
}

function removeWelcomeMessage() {
    const welcome = chatBox.querySelector('.welcome-message');
    if (welcome) {
        welcome.style.animation = 'fadeOut 0.3s forwards';
        setTimeout(() => welcome.remove(), 300);
    }
}

function addMessage(content, isUser = false) {
    removeWelcomeMessage();
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${isUser ? 'user' : 'ai'}`;
    
    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = isUser ? '👤' : '🤖';
    
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    
    const bubble = document.createElement('div');
    bubble.className = 'message-bubble';
    bubble.textContent = content;
    
    const time = document.createElement('div');
    time.className = 'message-time';
    time.textContent = getCurrentTime();
    
    contentDiv.appendChild(bubble);
    contentDiv.appendChild(time);
    messageDiv.appendChild(avatar);
    messageDiv.appendChild(contentDiv);
    
    chatBox.appendChild(messageDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
    
    // Save to history
    saveChatHistory();
}

function showTypingIndicator() {
    typingIndicator.style.display = 'flex';
    chatBox.scrollTop = chatBox.scrollHeight;
}

function hideTypingIndicator() {
    typingIndicator.style.display = 'none';
}

function setStatus(text, online = true) {
    statusText.textContent = text;
    const dot = document.querySelector('.status-dot');
    dot.style.background = online ? 'var(--success)' : 'var(--error)';
}

async function sendMessage() {
    const message = userInput.value.trim();
    if (!message) return;
    
    // Disable input
    userInput.disabled = true;
    sendBtn.disabled = true;
    
    // Add user message
    addMessage(message, true);
    userInput.value = '';
    userInput.style.height = 'auto';
    charCount.textContent = '0/1000';
    
    // Show typing indicator
    showTypingIndicator();
    setStatus('Typing...');
    
    try {
        const response = await fetch('/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Session-ID': sessionId
            },
            body: JSON.stringify({ message })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        
        // Hide typing indicator
        hideTypingIndicator();
        
        // Add AI response
        addMessage(data.reply || 'Sorry, I could not generate a response.');
        setStatus('Online', true);
        
    } catch (error) {
        console.error('Error:', error);
        hideTypingIndicator();
        addMessage('Sorry, something went wrong. Please try again.', false);
        setStatus('Error', false);
        
        // Retry status
        setTimeout(() => setStatus('Online', true), 3000);
    } finally {
        // Re-enable input
        userInput.disabled = false;
        userInput.focus();
    }
}

function clearChat() {
    if (confirm('Are you sure you want to clear the chat history?')) {
        chatBox.innerHTML = `
            <div class="welcome-message">
                <div class="welcome-icon">👋</div>
                <h2>Welcome to AI Chat</h2>
                <p>I'm powered by Llama 3.3 on Cloudflare Workers AI. Ask me anything!</p>
            </div>
        `;
        
        // Clear session
        sessionId = generateSessionId();
        localStorage.setItem('sessionId', sessionId);
        localStorage.removeItem('chatHistory_' + sessionId);
        
        // Clear server-side memory
        fetch('/chat/clear', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Session-ID': sessionId
            }
        }).catch(err => console.error('Error clearing server memory:', err));
    }
}

function saveChatHistory() {
    const messages = Array.from(chatBox.querySelectorAll('.message')).map(msg => ({
        content: msg.querySelector('.message-bubble').textContent,
        isUser: msg.classList.contains('user'),
        time: msg.querySelector('.message-time').textContent
    }));
    
    localStorage.setItem('chatHistory_' + sessionId, JSON.stringify(messages));
}

function loadChatHistory() {
    const history = localStorage.getItem('chatHistory_' + sessionId);
    if (!history) return;
    
    try {
        const messages = JSON.parse(history);
        if (messages.length > 0) {
            removeWelcomeMessage();
            messages.forEach(msg => {
                const messageDiv = document.createElement('div');
                messageDiv.className = `message ${msg.isUser ? 'user' : 'ai'}`;
                
                const avatar = document.createElement('div');
                avatar.className = 'message-avatar';
                avatar.textContent = msg.isUser ? '👤' : '🤖';
                
                const contentDiv = document.createElement('div');
                contentDiv.className = 'message-content';
                
                const bubble = document.createElement('div');
                bubble.className = 'message-bubble';
                bubble.textContent = msg.content;
                
                const time = document.createElement('div');
                time.className = 'message-time';
                time.textContent = msg.time;
                
                contentDiv.appendChild(bubble);
                contentDiv.appendChild(time);
                messageDiv.appendChild(avatar);
                messageDiv.appendChild(contentDiv);
                
                chatBox.appendChild(messageDiv);
            });
            chatBox.scrollTop = chatBox.scrollHeight;
        }
    } catch (error) {
        console.error('Error loading chat history:', error);
    }
}

// Initialize
userInput.focus();