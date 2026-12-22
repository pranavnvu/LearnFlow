import api from './api';

export async function askQuestion({ documentId, question, conversationId = null }) {
  const payload = {
    document_id: Number(documentId),
    question,
  };
  if (conversationId) {
    payload.conversation_id = Number(conversationId);
  }
  const response = await api.post('/chat/ask', payload);
  return response.data;
}

export async function listConversations(documentId = null) {
  const params = documentId ? { document_id: Number(documentId) } : {};
  const response = await api.get('/chat/conversations', { params });
  return response.data;
}

export async function getConversation(conversationId) {
  const response = await api.get(`/chat/conversations/${conversationId}`);
  return response.data;
}
