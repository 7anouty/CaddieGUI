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

export interface SendChatResponse {
  reply: string;
  sessionId: string;
}

export const chatApi = {
  send: async (
    body: { message: string; sessionId?: string },
    token?: string,
  ): Promise<SendChatResponse> => {
    const data = await api.post<SendChatResponse>("/chat", body, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });

    return data as unknown as SendChatResponse;
  },

  listSessions: async (token?: string): Promise<ChatSession[]> => {
    const data = await api.get<ChatSession[]>("/chat/sessions", {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });

    return data as unknown as ChatSession[];
  },

  history: async (token?: string): Promise<ChatMessage[]> => {
    const data = await api.get<ChatMessage[]>("/chat/history", {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });

    return data as unknown as ChatMessage[];
  },

  getSessionMessages: async (
    sessionId: string,
    token?: string,
  ): Promise<ChatMessage[]> => {
    const data = await api.get<ChatMessage[]>(
      `/chat/sessions/${sessionId}/messages`,
      {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      },
    );

    return data as unknown as ChatMessage[];
  },

  deleteSession: (sessionId: string, token?: string) =>
    api.delete(`/chat/sessions/${sessionId}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    }),
};
