var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// workers/memory.js
var memoryStore = /* @__PURE__ */ new Map();
var EXPIRATION_MS = 30 * 60 * 1e3;
async function getMemory(sessionId) {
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
__name(getMemory, "getMemory");
async function saveMemory(sessionId, messages) {
  if (!sessionId) {
    return;
  }
  memoryStore.set(sessionId, {
    messages,
    timestamp: Date.now()
  });
}
__name(saveMemory, "saveMemory");
async function clearMemory(sessionId) {
  if (sessionId) {
    memoryStore.delete(sessionId);
  }
}
__name(clearMemory, "clearMemory");

// workers/workflow.js
var SYSTEM_PROMPT = `You are a helpful AI assistant. Respond clearly, politely, and provide useful answers.
Remember the user's previous messages in this session to maintain context.
Keep responses concise but informative. Use a friendly, conversational tone.`;
async function handleChat(request, env) {
  try {
    const { message } = await request.json();
    if (!message || typeof message !== "string" || message.trim().length === 0) {
      return jsonResponse({ error: "Message is required" }, 400);
    }
    if (message.length > 1e3) {
      return jsonResponse({ error: "Message too long (max 1000 characters)" }, 400);
    }
    const sessionId = request.headers.get("X-Session-ID") || generateSessionId();
    let memory = await getMemory(sessionId);
    memory.push({
      role: "user",
      content: message.trim()
    });
    const reply = await callLLM(memory, env);
    memory.push({
      role: "assistant",
      content: reply
    });
    if (memory.length > 20) {
      memory = memory.slice(-20);
    }
    await saveMemory(sessionId, memory);
    return jsonResponse({
      reply,
      sessionId,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  } catch (error) {
    console.error("Chat error:", error);
    return jsonResponse({
      error: "Failed to process message",
      message: error.message
    }, 500);
  }
}
__name(handleChat, "handleChat");
async function handleClearChat(request) {
  try {
    const sessionId = request.headers.get("X-Session-ID");
    if (sessionId) {
      await clearMemory(sessionId);
    }
    return jsonResponse({
      success: true,
      message: "Chat history cleared"
    });
  } catch (error) {
    console.error("Clear chat error:", error);
    return jsonResponse({
      error: "Failed to clear chat",
      message: error.message
    }, 500);
  }
}
__name(handleClearChat, "handleClearChat");
async function callLLM(memory, env) {
  try {
    if (!env || !env.AI) {
      console.warn("AI binding not available, using fallback response");
      return getFallbackResponse(memory);
    }
    const messages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...memory
    ];
    const response = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
      messages,
      max_tokens: 512,
      temperature: 0.7,
      top_p: 0.9
    });
    if (response && response.response) {
      return response.response.trim();
    }
    return getFallbackResponse(memory);
  } catch (error) {
    console.error("LLM call error:", error);
    return getFallbackResponse(memory);
  }
}
__name(callLLM, "callLLM");
function getFallbackResponse(memory) {
  const lastMessage = memory[memory.length - 1]?.content || "";
  const lower = lastMessage.toLowerCase();
  if (lower.includes("hello") || lower.includes("hi")) {
    return "Hello! I'm an AI assistant powered by Cloudflare Workers AI. How can I help you today?";
  }
  if (lower.includes("how are you")) {
    return "I'm doing well, thank you for asking! I'm here to help you with any questions you have.";
  }
  if (lower.includes("what can you do") || lower.includes("help")) {
    return "I can help you with a variety of tasks including answering questions, providing information, helping with problem-solving, and having conversations. What would you like to know?";
  }
  if (lower.includes("thank")) {
    return "You're welcome! Is there anything else I can help you with?";
  }
  if (lower.includes("bye") || lower.includes("goodbye")) {
    return "Goodbye! Feel free to come back if you have more questions.";
  }
  return `I understand you said: "${lastMessage}". I'm currently running in fallback mode. For full AI capabilities, please ensure Workers AI is properly configured.`;
}
__name(getFallbackResponse, "getFallbackResponse");
function generateSessionId() {
  return "session_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9);
}
__name(generateSessionId, "generateSessionId");
function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-Session-ID"
    }
  });
}
__name(jsonResponse, "jsonResponse");

// workers/worker.js
var corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Session-ID"
};
var worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders
      });
    }
    try {
      if (url.pathname === "/chat" && request.method === "POST") {
        return await handleChat(request, env);
      }
      if (url.pathname === "/chat/clear" && request.method === "POST") {
        return await handleClearChat(request);
      }
      if (url.pathname === "/health") {
        return new Response(JSON.stringify({
          status: "healthy",
          timestamp: (/* @__PURE__ */ new Date()).toISOString(),
          version: "1.0.0"
        }), {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            ...corsHeaders
          }
        });
      }
      return await env.ASSETS.fetch(request);
    } catch (error) {
      console.error("Worker error:", error);
      return new Response(JSON.stringify({
        error: "Internal server error",
        message: error.message
      }), {
        status: 500,
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders
        }
      });
    }
  }
};

// ../../../../Program Files/nvm/v22.18.0/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../../../Program Files/nvm/v22.18.0/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    return Response.json(error, {
      status: 500,
      headers: { "MF-Experimental-Error-Stack": "true" }
    });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-lvRMgi/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// ../../../../Program Files/nvm/v22.18.0/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-lvRMgi/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=worker.js.map
