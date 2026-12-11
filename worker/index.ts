import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";
import { sessionGate } from '../lib/idle-session';
import { advanceAgencyAi } from '../lib/agency-ai';
import { advanceScheduledAi } from '../lib/active-ai';
import { getServers } from '../lib/servers';

const worker = {
  scheduled(controller: ScheduledController, env: Cloudflare.Env, ctx: ExecutionContext) {
    if (!env.DB) return;
    ctx.waitUntil((async () => {
      await advanceAgencyAi(env.DB, controller.scheduledTime);
      for(const world of await getServers())
        if(world.isOpen&&world.status==='online')
          await advanceScheduledAi(env.DB,world.id,controller.scheduledTime);
    })().catch(error => {
      console.error('Scheduled agency AI tick failed', error);
    }));
  },
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    return runWithConnectorBinding(binding, async () => {
      try { return await sessionGate(request, env.DB, (authenticatedRequest?: Request) => handler.fetch(authenticatedRequest ?? request, env, ctx), Date.now(), (env as Cloudflare.Env & {IRONCLAD_LOCAL_DEMO?:string}).IRONCLAD_LOCAL_DEMO === '1'); }
      catch { return Response.json({error:'Session service unavailable.'},{status:503,headers:{'Cache-Control':'no-store'}}); }
    });
  },
};

export default worker;
