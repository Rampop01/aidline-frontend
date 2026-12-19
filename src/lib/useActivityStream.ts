'use client';

import { useEffect, useRef } from 'react';

import { api } from './api';

export interface StreamMessage {
  id: string;
  event: string;
  data: string;
}

export function useActivityStream(
  onMessage: (message: StreamMessage) => void,
  campaignId?: string,
) {
  const onMessageRef = useRef(onMessage);

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    let stopped = false;
    let lastEventId = '';
    let retryDelay = 1000;
    let retryTimer: number | undefined;
    let controller: AbortController | undefined;

    const scheduleReconnect = () => {
      if (stopped || document.hidden || retryTimer !== undefined) return;
      retryTimer = window.setTimeout(() => {
        retryTimer = undefined;
        void connect();
      }, retryDelay);
      retryDelay = Math.min(retryDelay * 2, 30_000);
    };

    const connect = async () => {
      if (stopped || document.hidden) return;

      const requestController = new AbortController();
      controller = requestController;
      try {
        const headers = new Headers({ Accept: 'text/event-stream' });
        if (lastEventId) headers.set('Last-Event-ID', lastEventId);
        const response = await fetch(api.activityStreamUrl(campaignId), {
          headers,
          cache: 'no-store',
          signal: requestController.signal,
        });
        if (!response.ok) throw new Error(`Activity stream returned ${response.status}`);
        const reader = response.body?.getReader();
        if (!reader) throw new Error('Activity stream has no response body');

        const decoder = new TextDecoder();
        let lineBuffer = '';
        let eventName = '';
        let dataLines: string[] = [];

        const consumeLine = (rawLine: string) => {
          const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
          if (line === '') {
            if (dataLines.length > 0) {
              onMessageRef.current({
                id: lastEventId,
                event: eventName || 'message',
                data: dataLines.join('\n'),
              });
              retryDelay = 1000;
            }
            eventName = '';
            dataLines = [];
            return;
          }
          if (line.startsWith(':')) return;

          const separator = line.indexOf(':');
          const field = separator < 0 ? line : line.slice(0, separator);
          const value = separator < 0 ? '' : line.slice(separator + 1).replace(/^ /, '');
          if (field === 'event') eventName = value;
          if (field === 'data') dataLines.push(value);
          if (field === 'id' && !value.includes('\0')) lastEventId = value;
        };

        while (!stopped && !requestController.signal.aborted) {
          const { value, done } = await reader.read();
          if (done) break;
          lineBuffer += decoder.decode(value, { stream: true });
          const lines = lineBuffer.split('\n');
          lineBuffer = lines.pop() ?? '';
          for (const line of lines) consumeLine(line);
        }
        if (!stopped && !requestController.signal.aborted && !document.hidden) {
          scheduleReconnect();
        }
      } catch {
        if (!stopped && !requestController.signal.aborted && !document.hidden) {
          scheduleReconnect();
        }
      } finally {
        if (controller === requestController) controller = undefined;
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (retryTimer !== undefined) window.clearTimeout(retryTimer);
        retryTimer = undefined;
        controller?.abort();
      } else {
        retryDelay = 1000;
        void connect();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    void connect();

    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
      controller?.abort();
    };
  }, [campaignId]);
}
