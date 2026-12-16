import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { initLlama, type LlamaContext } from 'llama.rn';
import { ensureModels } from './modelStore';

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  imageUri?: string;
};
export type Status = 'loading' | 'ready' | 'generating' | 'error';

const SYSTEM_PROMPT = 'You are a helpful assistant. Reply briefly.';
const HISTORY_LIMIT = 6;

export function useQwenChat() {
  const contextRef = useRef<LlamaContext | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      let context: LlamaContext | null = null;
      try {
        setStatus('loading');
        setError(null);
        const { model, mmproj } = await ensureModels(
          p => !cancelled && setProgress(p),
        );
        if (cancelled) return;

        context = await initLlama({
          model,
          n_ctx: 4096, // images need more room
          n_gpu_layers: Platform.OS === 'ios' ? 99 : 0,
          ctx_shift: false, // required for multimodal
        });
        const visionReady = await context.initMultimodal({
          path: mmproj,
          use_gpu: false,
        });
        if (!visionReady) {
          throw new Error('Could not enable image support.');
        }
        if (cancelled) {
          await context.release();
          return;
        }
        contextRef.current = context;
        setStatus('ready');
      } catch (e) {
        await context?.release();
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Model load failed.');
          setStatus('error');
        }
      }
    })();

    return () => {
      cancelled = true;
      const current = contextRef.current;
      contextRef.current = null;
      current?.stopCompletion().finally(() => current.release());
    };
  }, [attempt]);

  const send = useCallback(
    async (text: string, imageUri?: string) => {
      const context = contextRef.current;
      const content = text.trim() || (imageUri ? 'Describe this image.' : '');
      if (!context || !content || status !== 'ready') return;

      const user: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content,
        imageUri,
      };
      const replyId = `a-${Date.now()}`;
      // older messages go as text only, so old images do not fill the context
      const history = messages
        .slice(-HISTORY_LIMIT)
        .map(m => ({ role: m.role, content: m.content }));

      setMessages(prev => [
        ...prev,
        user,
        { id: replyId, role: 'assistant', content: '' },
      ]);
      setStatus('generating');
      setError(null);

      const setReply = (value: string) =>
        setMessages(prev =>
          prev.map(m => (m.id === replyId ? { ...m, content: value } : m)),
        );

      let buffer = '';
      let lastPaint = 0;

      try {
        const result = await context.completion(
          {
            messages: [
              { role: 'system', content: SYSTEM_PROMPT },
              ...history,
              {
                role: 'user',
                content: imageUri
                  ? [
                      { type: 'text', text: content },
                      { type: 'image_url', image_url: { url: imageUri } },
                    ]
                  : content,
              },
            ],
            jinja: true,
            enable_thinking: false,
            n_predict: imageUri ? 1024 : 256,
            temperature: imageUri ? 0.2 : 0.7,
            stop: ['<|im_end|>', '<|endoftext|>'],
          },
          ({ token }) => {
            buffer += token;
            if (Date.now() - lastPaint > 60) {
              lastPaint = Date.now();
              setReply(buffer);
            }
          },
        );
        console.log('result', result);
        setReply(result.text.trim());
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Generation failed.');
      } finally {
        setStatus('ready');
      }
    },
    [messages, status],
  );

  const stop = useCallback(() => contextRef.current?.stopCompletion(), []);
  const retry = useCallback(() => setAttempt(a => a + 1), []);

  return { status, progress, error, messages, send, stop, retry };
}
