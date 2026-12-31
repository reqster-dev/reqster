import { sessionTabsSchema, type SessionTabs } from '@reqster/shared';
import type { FastifyInstance } from 'fastify';
import { saveSessionTabs, takeSessionTabs } from '../db/repositories/sessionTabs.js';
import { parseBody } from './helpers.js';

/** Açık sekmelerin geçici kaydı: arayüz değiştikçe yazar, açılışta bir kez alır (alınan kayıt silinir) */
export function sessionRoutes(app: FastifyInstance): void {
  app.put('/session/tabs', (req, reply) => {
    const body = parseBody(sessionTabsSchema, req.body, reply);
    if (!body) return;
    saveSessionTabs(body as SessionTabs);
    return reply.code(204).send();
  });

  app.post('/session/tabs/take', (): { session: SessionTabs | null } => ({ session: takeSessionTabs() }));
}
