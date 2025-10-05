import { getMemory, saveMemory, clearMemory } from './memory.js';

const SYSTEM_PROMPT = `You are a helpful AI assistant. Respond clearly, politely, and provide useful answers.
Remember the user's previous messages in this session to maintain context.
Keep responses concise but informative. Use a friendly, conversational tone.`;

export async function handleChat(request, env) {
    try {
        const { message } = await request.json();
        
        if (!message || typeof message !== 'string' || message.trim().length === 0) {
            return jsonResponse({ error: 'Message is required' }, 400);
        }
        
        if (message.length > 1000) {
            return jsonResponse({ error: 'Message too long (max 1000 characters)' }, 400);
        }
        
        const sessionId = request.headers.get('X-Session-ID') || generateSessionId();
        
        let memory = await getMemory(sessionId);
        
        memory.push({
            role: 'user',
            content: message.trim()
        });
        
        const reply = await callLLM(memory, env);
        
        memory.push({
            role: 'assistant',
            content: reply
        });
        
        if (memory.length > 20) {
            memory = memory.slice(-20);
        }
        await saveMemory(sessionId, memory);
        
        return jsonResponse({
            reply,
            sessionId,
            timestamp: new Date().toISOString()
        });
        
    } catch (error) {
        console.error('Chat error:', error);
        return jsonResponse({
            error: 'Failed to process message',
            message: error.message
        }, 500);
    }
}

export async function handleClearChat(request) {
    try {
        const sessionId = request.headers.get('X-Session-ID');
        
        if (sessionId) {
            await clearMemory(sessionId);
        }
        
        return jsonResponse({
            success: true,
            message: 'Chat history cleared'
        });
        
    } catch (error) {
        console.error('Clear chat error:', error);
        return jsonResponse({
            error: 'Failed to clear chat',
            message: error.message
        }, 500);
    }
}

async function callLLM(memory, env) {
    try {
        if (!env || !env.AI) {
            console.warn('AI binding not available, using fallback response');
            return getFallbackResponse(memory);
        }
        
        const messages = [
            { role: 'system', content: SYSTEM_PROMPT },
            ...memory
        ];
        
        const response = await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
            messages: messages,
            max_tokens: 512,
            temperature: 0.7,
            top_p: 0.9,
        });
        
        if (response && response.response) {
            return response.response.trim();
        }
        
        return getFallbackResponse(memory);
        
    } catch (error) {
        console.error('LLM call error:', error);
        return getFallbackResponse(memory);
    }
}

function getFallbackResponse(memory) {
    const lastMessage = memory[memory.length - 1]?.content || '';
    
    const lower = lastMessage.toLowerCase();
    
    if (lower.includes('hello') || lower.includes('hi')) {
        return "Hello! I'm an AI assistant powered by Cloudflare Workers AI. How can I help you today?";
    }
    
    if (lower.includes('how are you')) {
        return "I'm doing well, thank you for asking! I'm here to help you with any questions you have.";
    }
    
    if (lower.includes('what can you do') || lower.includes('help')) {
        return "I can help you with a variety of tasks including answering questions, providing information, helping with problem-solving, and having conversations. What would you like to know?";
    }
    
    if (lower.includes('thank')) {
        return "You're welcome! Is there anything else I can help you with?";
    }
    
    if (lower.includes('bye') || lower.includes('goodbye')) {
        return "Goodbye! Feel free to come back if you have more questions.";
    }
    
    return `I understand you said: "${lastMessage}". I'm currently running in fallback mode. For full AI capabilities, please ensure Workers AI is properly configured.`;
}

function generateSessionId() {
    return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

function jsonResponse(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, X-Session-ID',
        }
    });
}