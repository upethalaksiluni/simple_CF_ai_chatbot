import { handleChat, handleClearChat } from './workflow.js';

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Session-ID',
};

export default {
    async fetch(request, env, ctx) {
        const url = new URL(request.url);
        if (request.method === 'OPTIONS') {
            return new Response(null, {
                status: 204,
                headers: corsHeaders
            });
        }
        try {
            if (url.pathname === '/chat' && request.method === 'POST') {
                return await handleChat(request, env);
            }
            if (url.pathname === '/chat/clear' && request.method === 'POST') {
                return await handleClearChat(request);
            }
            if (url.pathname === '/health') {
                return new Response(JSON.stringify({ 
                    status: 'healthy',
                    timestamp: new Date().toISOString(),
                    version: '1.0.0'
                }), {
                    status: 200,
                    headers: {
                        'Content-Type': 'application/json',
                        ...corsHeaders
                    }
                });
            }
            return await env.ASSETS.fetch(request);
        } catch (error) {
            console.error('Worker error:', error);
            return new Response(JSON.stringify({ 
                error: 'Internal server error',
                message: error.message 
            }), {
                status: 500,
                headers: {
                    'Content-Type': 'application/json',
                    ...corsHeaders
                }
            });
        }
    }
};