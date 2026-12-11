/**
 * Cancelamento self-service e portal de cobrança.
 *
 * Cancelar marca cancel_at_period_end (acesso até o fim do período já
 * pago) E cancela a recorrência no gateway (MP preapproval / Stripe
 * subscription). PayPal/Pix avulso são cobrança única: nada a cancelar
 * no gateway. Se o gateway falhar ou o provedor não for identificável,
 * o cancelamento local vale, o estado fica gateway_cancel_pending=1 e
 * um retry 'cancel_gateway' tenta de novo — acesso pago vigente nunca
 * é apagado por falha de gateway.
 */
import type { Express, Response } from 'express';
import { getDb, findEmpresa } from '../lib/db.js';
import { autenticarToken, isAdminUser, type AuthRequest } from '../lib/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { markCancelAtPeriodEnd } from '../services/billingService.js';
import { stripeConfigured, criarPortalSession } from '../stripeBilling.js';
import {
  cancelGatewayRecurrence,
  ensureGatewayCancelColumns,
  registerGatewayCancelRetryHandler,
} from '../lib/gatewayCancel.js';

function podeGerir(req: AuthRequest, empresaId: string): boolean {
  if (isAdminUser(req.user)) return true;
  return Boolean(req.user?.empresa_id && req.user.empresa_id === empresaId);
}

export function mountSubscriptionRoutes(app: Express) {
  registerGatewayCancelRetryHandler();

  /** Portal Stripe (cartão / fatura / cancelar no Stripe). */
  app.post(
    '/api/empresa/:ref/billing-portal',
    autenticarToken,
    asyncHandler(async (req: AuthRequest, res: Response) => {
      const emp = await findEmpresa(String(req.params.ref));
      if (!emp) return res.status(404).json({ error: 'Empresa não encontrada.' });
      if (!podeGerir(req, emp.id)) return res.status(403).json({ error: 'Sem permissão.' });

      if (!stripeConfigured() || !emp.stripe_customer_id) {
        return res.status(400).json({
          error:
            'Portal Stripe indisponível. Use cancelamento local ou complete um checkout com cartão.',
          code: 'NO_STRIPE_CUSTOMER',
        });
      }

      const portal = await criarPortalSession(String(emp.stripe_customer_id));
      res.json({ success: true, url: portal.url, provider: 'stripe' });
    })
  );

  /**
   * Cancela ao fim do período já pago: flag local + recorrência no
   * gateway. Não bloqueia imediatamente nem apaga acesso pago.
   */
  app.post(
    '/api/empresa/:ref/cancelar-assinatura',
    autenticarToken,
    asyncHandler(async (req: AuthRequest, res: Response) => {
      const db = getDb();
      await ensureGatewayCancelColumns(db);
      const emp = await findEmpresa(String(req.params.ref));
      if (!emp) return res.status(404).json({ error: 'Empresa não encontrada.' });
      if (!podeGerir(req, emp.id)) return res.status(403).json({ error: 'Sem permissão.' });

      if (emp.status !== 'ativo' && emp.status !== 'trial') {
        return res.status(400).json({ error: 'Não há assinatura ativa para cancelar.' });
      }

      const alreadyLocal = Number(emp.cancel_at_period_end) === 1;
      if (!alreadyLocal) {
        await markCancelAtPeriodEnd(db, emp.id, emp.expira_em || null);
      }

      // Gateway: mesmo se já estava cancelado localmente, uma pendência
      // anterior precisa ser tentada de novo (não fingir que cancelou).
      const gateway = await cancelGatewayRecurrence(db, emp.id, emp);

      let portal_url: string | null = null;
      if (gateway.gateway_cancel_pending && stripeConfigured() && emp.stripe_customer_id) {
        try {
          const portal = await criarPortalSession(String(emp.stripe_customer_id));
          portal_url = portal.url;
        } catch {
          /* */
        }
      }

      const pendente = gateway.gateway_cancel_pending;
      res.status(pendente ? 202 : 200).json({
        success: true,
        already: alreadyLocal && !pendente,
        cancel_at_period_end: true,
        expira_em: emp.expira_em,
        provider: gateway.provider,
        gateway_cancel: gateway.gateway_cancel,
        gateway_cancel_pending: pendente,
        portal_url,
        mensagem: pendente
          ? `Cancelamento registrado. Você continua com acesso até ${emp.expira_em || 'o fim do período já pago'}. A confirmação no provedor de pagamento está pendente e será refeita automaticamente; se houver cobrança indevida, fale com o suporte.`
          : emp.expira_em
            ? `Cancelamento agendado. Você continua com acesso até ${emp.expira_em}. Sem cobrança no próximo ciclo.`
            : 'Cancelamento agendado. Acesso permanece até o fim do período já pago.',
      });
    })
  );

  /** Desfaz pedido de cancelamento (antes do fim do período). */
  app.post(
    '/api/empresa/:ref/reativar-assinatura',
    autenticarToken,
    asyncHandler(async (req: AuthRequest, res: Response) => {
      const db = getDb();
      await ensureGatewayCancelColumns(db);
      const emp = await findEmpresa(String(req.params.ref));
      if (!emp) return res.status(404).json({ error: 'Empresa não encontrada.' });
      if (!podeGerir(req, emp.id)) return res.status(403).json({ error: 'Sem permissão.' });

      if (emp.status !== 'ativo') {
        return res.status(400).json({
          error: 'Só é possível reativar se o status ainda for ativo (antes do bloqueio).',
        });
      }

      // Se a recorrência já foi cancelada no gateway (ou o cancelamento
      // está pendente e o retry pode executá-lo), limpar a flag local
      // fingiria uma renovação que não vai acontecer.
      if (emp.gateway_cancelled_at || Number(emp.gateway_cancel_pending) === 1) {
        return res.status(409).json({
          error:
            'A recorrência já foi cancelada no provedor de pagamento (ou o cancelamento está em andamento). Para continuar após o período pago, faça um novo checkout.',
          code: 'GATEWAY_ALREADY_CANCELLED',
          expira_em: emp.expira_em,
        });
      }

      await db.run(`UPDATE empresas SET cancel_at_period_end = 0 WHERE id = ?`, [emp.id]);
      res.json({
        success: true,
        cancel_at_period_end: false,
        mensagem: 'Pedido de cancelamento removido. A assinatura segue normal.',
      });
    })
  );
}
