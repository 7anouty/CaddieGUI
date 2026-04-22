import api from "./client";

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export const chatApi = {
  // Send a message and get AI response
  send: (body: { message: string; sessionId?: string }) =>
    api.post<ChatMessage>("/chat", body),

  // List all chat sessions for the current user
  listSessions: () => api.get<ChatSession[]>("/chat/sessions"),

  // Get full chat history (most recent messages across sessions)
  history: () => api.get<ChatMessage[]>("/chat/history"),

  // Get all messages for a specific session
  getSessionMessages: (sessionId: string) =>
    api.get<ChatMessage[]>(`/chat/sessions/${sessionId}/messages`),

  // Delete a chat session
  deleteSession: (sessionId: string) =>
    api.delete(`/chat/sessions/${sessionId}`),
};
