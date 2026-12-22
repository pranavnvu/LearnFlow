import api from './api';

export const NOTE_FORMATS = [
  { value: 'short_notes', label: 'Short notes' },
  { value: 'detailed_notes', label: 'Detailed notes' },
  { value: 'chapter_summary', label: 'Chapter summary' },
  { value: 'important_points', label: 'Important points' },
  { value: 'key_definitions', label: 'Key definitions' },
  { value: 'exam_revision', label: 'Exam-oriented revision notes' },
];

export async function generateNote({ documentId, topic, noteFormat }) {
  const response = await api.post('/notes/generate', {
    document_id: Number(documentId),
    topic,
    note_format: noteFormat,
  });
  return response.data;
}

export async function listNotes(documentId = null) {
  const params = documentId ? { document_id: Number(documentId) } : {};
  const response = await api.get('/notes', { params });
  return response.data;
}

export async function getNote(noteId) {
  const response = await api.get(`/notes/${noteId}`);
  return response.data;
}

export async function updateNote(noteId, { title, content }) {
  const response = await api.put(`/notes/${noteId}`, { title, content });
  return response.data;
}

export async function deleteNote(noteId) {
  const response = await api.delete(`/notes/${noteId}`);
  return response.data;
}
