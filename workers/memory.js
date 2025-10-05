const memoryStore = new Map();

const EXPIRATION_MS = 30 * 60 * 1000;

export async function getMemory(sessionId) {
    if (!sessionId) {
        return [];
    }
    
    const stored = memoryStore.get(sessionId);
    
    if (!stored) {
        return [];
    }
    
    const now = Date.now();
    if (now - stored.timestamp > EXPIRATION_MS) {
        memoryStore.delete(sessionId);
        return [];
    }
    
    return stored.messages || [];
}

export async function saveMemory(sessionId, messages) {
    if (!sessionId) {
        return;
    }
    
    memoryStore.set(sessionId, {
        messages,
        timestamp: Date.now()
    });
}

export async function clearMemory(sessionId) {
    if (sessionId) {
        memoryStore.delete(sessionId);
    }
}