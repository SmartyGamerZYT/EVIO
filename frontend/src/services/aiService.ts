export interface AIAnalysisRequest { prompt: string; context?: string }
import { neonAuthClient } from './neonAuth';

export async function askAIAssistant(prompt: string, context?: string): Promise<string> {
  try {
    const auth = neonAuthClient;
    if (!auth) throw new Error('Sign in is required to use the AI assistant.');
    const { data: tokenData, error: tokenError } = await auth.token();
    if (tokenError || !tokenData?.token) throw new Error('Your sign-in session is unavailable. Please sign in again.');
    const response = await fetch('/api/ai', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenData.token}` },
      body: JSON.stringify({ prompt, context })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `AI service error ${response.status}`);
    return data.answer || 'No AI response generated.';
  } catch (error) {
    console.error('AI assistant error:', error);
    return `AI service unavailable: ${error instanceof Error ? error.message : 'Check your connection.'}`;
  }
}
