# Checklist gates externos — Meta / HubSpot / Ryze (2026-12-16)

> Somente preparação. Nada submetido, nenhum OAuth iniciado, nada ativado.
> Sem segredos neste documento. Custo zero. Não deletar nada.

## 1. Meta — template utilitário WhatsApp (Dot)

Estado evidenciado:
- WhatsApp oficial mergeado em `LU9DI/backend` (#170, #171, #174, #175; 14/12).
- Gate proativo do Dot: **OFF**. Proativo só via template fora da janela de 24h.
- Template utilitário: **sem evidência de aprovação/ativação** (`template_name` vem do body, sem nome fixo no código).
- Regra: WhatsApp só para recuperação/resolução de pendências, nunca convite de avaliação Google (idêntico p/ notas 1–5).

Falta / quem autoriza:
- [ ] Lucas (dono da conta Meta/WABA) confirmar: template já existe? nome, idioma, categoria utilitária, status na Meta.
- [ ] Lucas autorizar explicitamente submissão/ativação, se ainda não existir/aprovado.

Passos seguros (não executar sem autorização):
1. Lucas abre o WhatsApp Manager e confere (somente leitura) template/status; reporta nome+status, sem token.
2. Se faltar: preparar texto utilitário (pendência/recuperação, sem marketing, sem review gating) e revisar com GPT.
3. Só então, com ordem de Lucas: submeter na Meta, aguardar aprovação, configurar nome aprovado no backend, manter gate OFF até teste controlado aprovado por Lucas.

## 2. HubSpot — permissão `brand_identity.read`

Estado: permissão **bloqueada** (ausente no repo: busca `brand_identity` = 0 ocorrências em 16/12).

Falta / quem autoriza:
- [ ] Admin do portal HubSpot (Lucas) conceder/confirmar escopo `brand_identity.read` no app/integração.
- [ ] Lucas confirmar se a integração é necessária agora (sem custo novo).

Passos seguros (não executar sem autorização):
1. Lucas confere no HubSpot (somente leitura) app/scopes atuais; reporta sem segredo/token.
2. Se decidir seguir: admin adiciona o escopo mínimo `brand_identity.read` (somente leitura), sem escopos de escrita.
3. Reautorização OAuth só por Lucas, no navegador dele; depois validar leitura em ambiente controlado.

## 3. Ryze — OAuth Google Search Console

Estado: **bloqueado** — conector Ryze `not_connected` em 16/12 (ver `docs/SEO_MULTIPLICACAO_GSC_2026-12-16.md`); leitura GSC atual é pelo navegador com login salvo.

Falta / quem autoriza:
- [ ] Lucas decidir se Ryze vale o acesso OAuth ao GSC (propriedade `filtraai.com`).
- [ ] Lucas autorizar explicitamente o OAuth e o escopo mínimo somente leitura.

Passos seguros (não executar sem autorização):
1. Conferir (somente leitura) escopos pedidos pelo Ryze e política de dados antes de conectar.
2. OAuth feito por Lucas, conta dona da propriedade, escopo mínimo read-only; nenhum envio de sitemap/indexação via Ryze.
3. Validar com leitura comparada à baseline GSC de 16/12; revogar se divergir ou não agregar.

## Batch A (referência)

Sitemap comercial em produção em 16/12/2026 (10 URLs); leitura de 28 dias agendada para ~13/01/2027. Não expandir o lote antes da leitura com demanda comprovada.
